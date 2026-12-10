"""LisBOT's rules: the professor's methodology and how a conversation becomes a Gemini request."""
from pathlib import Path

from google.genai import types

from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole
from src.service import geminiService

METHODOLOGY_PATH = Path(__file__).resolve().parents[2] / "conhecimento" / "metodologia.md"
METHODOLOGY = METHODOLOGY_PATH.read_text(encoding="utf-8")

# Only the most recent interactions go to Gemini, so a long conversation
# doesn't grow the cost (and the wait) of every new question.
MAX_HISTORY_INTERACTIONS = 10

_GEMINI_ROLE = {MessageRole.USER: "user", MessageRole.MODEL: "model"}

# Shown (and saved) instead of an answer when the safety filters block the question or the answer.
BLOCKED_ANSWER = (
    "Não posso ajudar com esse pedido. "
    "Se tiver uma dúvida sobre Algoritmos, é só perguntar."
)

def _to_content(message: Message) -> types.Content:
    return types.Content(role=_GEMINI_ROLE[message.role], parts=[types.Part(text=message.content)])


class ChatService:

    def answer(self, history: list[Interaction], question: str) -> str:
        """Answers `question` in the context of the conversation's previous interactions."""
        contents = []
        answered = [interaction for interaction in history if interaction.answer is not None]
        for interaction in answered[-MAX_HISTORY_INTERACTIONS:]:
            contents.append(_to_content(interaction.question))
            contents.append(_to_content(interaction.answer))

        contents.append(_to_content(Message(role=MessageRole.USER, content=question)))
        return geminiService.generate(contents, METHODOLOGY)
