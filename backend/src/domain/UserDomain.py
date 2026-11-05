from pydantic import BaseModel, ConfigDict, Field
import re

login_pattern = re.compile(r"[a-z0-9_.@]{8,20}")

class User(BaseModel):
    model_config = ConfigDict(validate_assignment=True)
    
    user_id: int
    login: str
    password: str = Field(repr=False)
    activity: bool = True