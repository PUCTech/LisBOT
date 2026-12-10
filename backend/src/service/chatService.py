"""LisBOT's rules: the professor's methodology and how a conversation becomes a Gemini request."""
from pathlib import Path

from google.genai import types

from src.domain.ImageDomain import Image
from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole
from src.service import geminiService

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
        conversation's previous interactions. `question` may be empty when there is an image."""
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
        return geminiService.generate(contents, METHODOLOGY)
