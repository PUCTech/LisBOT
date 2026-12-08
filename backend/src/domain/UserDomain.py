from pydantic import BaseModel, ConfigDict, Field, field_validator
import re

LOGIN_PATTERN = re.compile(r"[a-z0-9_.@]{8,20}")

class User(BaseModel):
    model_config = ConfigDict(validate_assignment=True)

    user_id: int | None = None
    login: str
    password: str = Field(repr=False)
    activity: bool = True

    @field_validator("login")
    @classmethod
    def validate_login(cls, login: str) -> str:
        if not LOGIN_PATTERN.fullmatch(login):
            raise ValueError(
                "Login must be 8-20 characters using only lowercase letters, digits, '_', '.' or '@'."
            )
        return login
