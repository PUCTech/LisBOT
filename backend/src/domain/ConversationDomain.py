from pydantic import BaseModel
from InteractionDomain import Interaction


class Conversation(BaseModel):
    messages: dict[int, Interaction]
    user_id: int
    archived: bool = False
    title: str
    messages_count: int = 0