from pydantic import BaseModel, Field
from typing import List, Optional

class Conversation(BaseModel):
    conv: dict
    id_user: int
    archived: bool
    title: str