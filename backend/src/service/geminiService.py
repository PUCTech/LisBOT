"""Everything that talks to the Gemini API: client, model fallback, retries and File Search (RAG).

No LisBOT rules live here (those are in chatService); this module only knows how to call Google.
"""
import logging
import time

from google import genai
from google.genai import errors, types

from src.core.config import (
    GEMINI_API_KEY,
    GEMINI_DEADLINE_MS,
    GEMINI_FILE_SEARCH_STORE,
    GEMINI_MODELS,
    GEMINI_TIMEOUT_MS,
)

# Below this, a call can't produce an answer anyway: don't start it.
_MIN_CALL_MS = 3000

logger = logging.getLogger(__name__)


class GeminiUnavailableError(Exception):
    """Google could not answer now (overload, outage, timeout). Worth trying again later."""


class GeminiRequestError(Exception):
    """Our call is wrong: missing or invalid key, unknown model."""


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


def generate(contents: list[types.Content], system_instruction: str) -> str:
    """Returns the model's answer, trying each model in GEMINI_MODELS until one answers."""
    client = _get_client()
    deadline = time.monotonic() + GEMINI_DEADLINE_MS / 1000

    for model in GEMINI_MODELS:
        remaining_ms = int((deadline - time.monotonic()) * 1000)
        if remaining_ms < _MIN_CALL_MS:
            logger.warning("Gemini deadline reached before trying %s", model)
            break
        config = types.GenerateContentConfig(
            system_instruction=system_instruction,
            tools=_tools(),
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
            logger.warning("Gemini model %s unavailable: %s", model, error)
            continue
        except Exception:  # timeout or network failure; the traceback goes to the log
            logger.warning("Gemini model %s did not answer", model, exc_info=True)
            continue

        if response.text:
            return response.text
        # Empty answer (for example, blocked by a safety filter): try the next model.
        logger.warning("Gemini model %s returned an empty answer", model)

    raise GeminiUnavailableError("No Gemini model answered.")
