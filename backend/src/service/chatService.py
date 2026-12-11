"""LisBOT's rules: the professor's methodology and how a conversation becomes a Gemini request."""
import time
from pathlib import Path

from google.genai import types

from src.core.config import GEMINI_DEADLINE_MS
from src.domain.ImageDomain import Image
from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole
from src.service import geminiService, guardService
from src.service.latexCleaner import remove_latex

METHODOLOGY_PATH = Path(__file__).resolve().parents[2] / "conhecimento" / "metodologia.md"
METHODOLOGY = METHODOLOGY_PATH.read_text(encoding="utf-8")

# Only the most recent interactions go to Gemini, so a long conversation
# doesn't grow the cost (and the wait) of every new question.
MAX_HISTORY_INTERACTIONS = 10

_GEMINI_ROLE = {MessageRole.USER: "user", MessageRole.MODEL: "model"}


def _to_content(message: Message) -> types.Content:
    return types.Content(role=_GEMINI_ROLE[message.role], parts=[types.Part(text=message.content)])


class ChatService:

    def answer(self, history: list[Interaction], question: str, image: Image | None = None) -> str:
        """Answers `question` (and the attached image, if any) in the context of the
        conversation's previous interactions. `question` may be empty when there is an image.
        Questions outside the course get a fixed refusal without reaching the main model, and
        the answer is checked before it is returned (see guardService)."""
        # One budget for the scope check and the answer, so together they reach the front in time.
        deadline = time.monotonic() + GEMINI_DEADLINE_MS / 1000
        if not guardService.is_in_scope(history, question, image):
            return guardService.OUT_OF_SCOPE_ANSWER

        contents = []
        answered = [interaction for interaction in history if interaction.answer is not None]
        for interaction in answered[-MAX_HISTORY_INTERACTIONS:]:
            contents.append(_to_content(interaction.question))
            contents.append(_to_content(interaction.answer))

        parts = []
        if image is not None:
            parts.append(types.Part.from_bytes(data=image.data, mime_type=image.mime_type))
        if question:
            parts.append(types.Part(text=question))
        contents.append(types.Content(role="user", parts=parts))
        answer = geminiService.generate(contents, METHODOLOGY, deadline)
        # The chat has no math renderer: any $...$ the model still wrote becomes plain symbols.
        return remove_latex(guardService.check_answer(answer, METHODOLOGY))
