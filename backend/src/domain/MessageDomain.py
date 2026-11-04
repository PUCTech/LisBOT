from pydantic import BaseModel
from enum import IntEnum

class MessageRole(IntEnum):
    USER = 0
    MODEL = 1

class Message(BaseModel):
    role: MessageRole
    content: str

