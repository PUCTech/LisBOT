"""Everything that talks to the Gemini API: client, model fallback, retries and File Search (RAG).

No LisBOT rules live here (those are in chatService); this module only knows how to call Google.
"""
import json
import logging
import time

import httpx
from google import genai
from google.genai import errors, types

from src.core.config import (
    GEMINI_API_KEY,
    GEMINI_DEADLINE_MS,
    GEMINI_FILE_SEARCH_STORE,
    GEMINI_MODELS,
    GEMINI_TIMEOUT_MS,
)

# Google refuses a call whose deadline is under 10 s (400 INVALID_ARGUMENT), so with less
# time left than this a call can't even start.
_MIN_CALL_MS = 10000

logger = logging.getLogger(__name__)


class GeminiUnavailableError(Exception):
    """Google could not answer now (overload, outage, timeout). Worth trying again later."""


class GeminiTimeoutError(GeminiUnavailableError):
    """No model answered because time ran out, not because Google said it was overloaded."""


class GeminiRequestError(Exception):
    """Our call is wrong: missing or invalid key, unknown model."""

class GeminiBlockedError(Exception):
    """Google's safety filters blocked the question or the answer."""


# Google's safety filters are off by default on Gemini 2.5 and 3 models. The app is
# for students, so content with a medium or high chance of being harmful is blocked.
SAFETY_SETTINGS = [
    types.SafetySetting(category=category, threshold=types.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE)
    for category in (
        types.HarmCategory.HARM_CATEGORY_HARASSMENT,
        types.HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        types.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
        types.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    )
]

# Finish reasons that mean "a filter stopped the answer", not "the model failed".
_BLOCKED_FINISH_REASONS = {
    types.FinishReason.SAFETY,
    types.FinishReason.PROHIBITED_CONTENT,
    types.FinishReason.BLOCKLIST,
    types.FinishReason.SPII,
}

_client: genai.Client | None = None


def _get_client() -> genai.Client:
    # Created on first use so the API starts (and the tests run) without a key.
    global _client
    if _client is None:
        if not GEMINI_API_KEY:
            raise GeminiRequestError("GEMINI_API_KEY is not set. See .env.example.")
        _client = genai.Client(
            api_key=GEMINI_API_KEY,
            http_options=types.HttpOptions(
                # No SDK retries: it also retries timeouts (504), which spends the time
                # budget twice on the same slow model. The next model is the retry.
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
    return _client


def _tools() -> list[types.Tool] | None:
    if not GEMINI_FILE_SEARCH_STORE:
        return None
    return [
        types.Tool(
            file_search=types.FileSearch(file_search_store_names=[GEMINI_FILE_SEARCH_STORE])
        )
    ]

def _blocked_reason(response) -> str | None:
    """Why the filters blocked this response, or None if they didn't."""
    feedback = getattr(response, "prompt_feedback", None)
    if feedback is not None and feedback.block_reason:
        return f"question blocked: {feedback.block_reason}"
    for candidate in getattr(response, "candidates", None) or []:
        if candidate.finish_reason in _BLOCKED_FINISH_REASONS:
            return f"answer blocked: {candidate.finish_reason}"
    return None

def generate(contents: list[types.Content], system_instruction: str, deadline: float | None = None) -> str:
    """Returns the model's answer, trying each model in GEMINI_MODELS until one answers.

    `deadline` (a time.monotonic() value) lets the caller count time it already spent, such
    as the scope check; without it the budget is GEMINI_DEADLINE_MS from now."""
    client = _get_client()
    if deadline is None:
        deadline = time.monotonic() + GEMINI_DEADLINE_MS / 1000

    # True once a model fails for lack of time: then the student is told the answer took too
    # long, and "overloaded" is kept for when Google itself said so (503, quota).
    timed_out = False
    for model in GEMINI_MODELS:
        remaining_ms = int((deadline - time.monotonic()) * 1000)
        if remaining_ms < _MIN_CALL_MS:
            logger.warning("Gemini deadline reached before trying %s", model)
            timed_out = True
            break
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            tools=_tools(),
            safety_settings=SAFETY_SETTINGS,
            http_options=types.HttpOptions(
                timeout=min(GEMINI_TIMEOUT_MS, remaining_ms),
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )
        try:
            response = client.models.generate_content(model=model, contents=contents, config=config)
        except errors.ClientError as error:
            if error.code == 429:
                # Quota is per model (the free tier's daily limit, for example): the next one may still have some.
                logger.warning("Gemini model %s out of quota: %s", model, error)
                continue
            # Other 4xx (key, request): another model will fail the same way, so stop here.
            logger.error("Gemini request failed on %s: %s", model, error)
            raise GeminiRequestError(str(error)) from error
        except errors.ServerError as error:
            # 504 DEADLINE_EXCEEDED: the timeout we set ran out on Google's side.
            if error.code == 504:
                timed_out = True
            logger.warning("Gemini model %s unavailable: %s", model, error)
            continue
        except Exception as error:  # timeout or network failure; the traceback goes to the log
            if isinstance(error, (TimeoutError, httpx.TimeoutException)):
                timed_out = True
            logger.warning("Gemini model %s did not answer", model, exc_info=True)
            continue

        reason = _blocked_reason(response)
        if reason:
            # Every model applies the same filters, so trying the next one won't help.
            logger.warning("Gemini model %s %s", model, reason)
            raise GeminiBlockedError(reason)

        if response.text:
            return response.text
        logger.warning("Gemini model %s returned an empty answer", model)

    if timed_out:
        raise GeminiTimeoutError("No Gemini model answered in time.")
    raise GeminiUnavailableError("No Gemini model answered.")


def classify(
    contents: list[types.Content],
    system_instruction: str,
    schema: dict,
    model: str,
    timeout_ms: int,
) -> dict:
    """One quick call whose answer must be JSON following `schema`: used for checks, not for
    answering the student. No fallback to other models and no RAG, so it stays fast and cheap."""
    client = _get_client()
    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        response_mime_type="application/json",
        response_json_schema=schema,
        temperature=0,
        safety_settings=SAFETY_SETTINGS,
        http_options=types.HttpOptions(
            timeout=max(timeout_ms, _MIN_CALL_MS),
            retry_options=types.HttpRetryOptions(attempts=1),
        ),
    )
    try:
        response = client.models.generate_content(model=model, contents=contents, config=config)
    except errors.ClientError as error:
        if error.code == 429:
            raise GeminiUnavailableError(f"{model} out of quota") from error
        raise GeminiRequestError(str(error)) from error
    except Exception as error:  # overload, timeout or network failure
        raise GeminiUnavailableError(f"{model} did not answer") from error

    reason = _blocked_reason(response)
    if reason:
        raise GeminiBlockedError(reason)
    try:
        return json.loads(response.text)
    except (TypeError, ValueError) as error:
        raise GeminiUnavailableError(f"{model} did not return JSON") from error