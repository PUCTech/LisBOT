from pydantic import BaseModel
from src.domain.MessageDomain import Message

class Interaction(BaseModel):
    question: Message
    answer: Message | None = None