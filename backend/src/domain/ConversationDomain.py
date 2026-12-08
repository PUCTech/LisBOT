from pydantic import BaseModel
from src.domain.InteractionDomain import Interaction

class Conversation(BaseModel):
    conversation_id: int | None = None
    messages: dict[int, Interaction]
    user_id: int
    archived: bool = False
    title: str
    @property
    def messages_count(self) -> int:
        return len(self.messages)