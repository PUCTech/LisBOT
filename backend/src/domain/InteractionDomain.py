from pydantic import BaseModel
from MessageDomain import Message

class Interaction(BaseModel):
    question: Message
    answer: Message | None = None