"""Everything that talks to the Gemini API: client, model fallback, retries and File Search (RAG).

No LisBOT rules live here (those are in chatService); this module only knows how to call Google.
"""
import logging

from google import genai
from google.genai import errors, types

from src.core.config import (
    GEMINI_API_KEY,
    GEMINI_FILE_SEARCH_STORE,
    GEMINI_MODELS,
    GEMINI_TIMEOUT_MS,
)

logger = logging.getLogger(__name__)


class GeminiUnavailableError(Exception):
    """Google could not answer now (overload, outage, timeout). Worth trying again later."""


class GeminiRequestError(Exception):
    """Our call is wrong: missing or invalid key, unknown model, quota exceeded."""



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
                timeout=GEMINI_TIMEOUT_MS,
                # The SDK retries 5 times by default; 2 keeps a student from waiting minutes.
                retry_options=types.HttpRetryOptions(attempts=2),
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
    feedback = response.prompt_feedback
    if feedback is not None and feedback.block_reason:
        return f"question blocked: {feedback.block_reason}"
    for candidate in response.candidates or []:
        if candidate.finish_reason in _BLOCKED_FINISH_REASONS:
            return f"answer blocked: {candidate.finish_reason}"
    return None

def generate(contents: list[types.Content], system_instruction: str) -> str:
    """Returns the model's answer, trying each model in GEMINI_MODELS until one answers."""
    client = _get_client()
    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        tools=_tools(),
        safety_settings=SAFETY_SETTINGS,
    )

    for model in GEMINI_MODELS:
        try:
            response = client.models.generate_content(model=model, contents=contents, config=config)
        except errors.ClientError as error:
            # 4xx: another model will fail the same way, so stop here.
            logger.error("Gemini request failed on %s: %s", model, error)
            raise GeminiRequestError(str(error)) from error
        except errors.ServerError as error:
            logger.warning("Gemini model %s unavailable: %s", model, error)
            continue
        except Exception:  # timeout or network failure; the traceback goes to the log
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

    raise GeminiUnavailableError("No Gemini model answered.")
