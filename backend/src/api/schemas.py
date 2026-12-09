"""Request and response bodies of the HTTP API.

Kept apart from src.domain so the API never exposes internal fields
(such as the user's password hash) by accident.
"""
from pydantic import BaseModel, Field, field_validator

from src.domain.ConversationDomain import Conversation
from src.domain.MessageDomain import MessageRole
from src.domain.UserDomain import User

# Argon2 accepts any length; the upper bound only stops absurdly large payloads.
Password = Field(min_length=8, max_length=128)


# ---------- auth ----------

class RegisterRequest(BaseModel):
    login: str
    password: str = Password

    @field_validator("login")
    @classmethod
    def validate_login(cls, login: str) -> str:
        # Same rule as the User domain model, checked here so a bad login is a 422.
        return User.validate_login(login)


class LoginRequest(BaseModel):
    login: str
    password: str


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Password


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserResponse(BaseModel):
    user_id: int
    login: str

    @classmethod
    def from_domain(cls, user: User) -> "UserResponse":
        return cls(user_id=user.user_id, login=user.login)


# ---------- conversations ----------

class CreateConversationRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class MessageResponse(BaseModel):
    role: MessageRole
    content: str


class InteractionResponse(BaseModel):
    question: MessageResponse
    answer: MessageResponse | None = None


# Long enough for a full exercise statement plus the student's pseudocode;
# the cap stops one request from spending the Gemini quota.
MAX_MESSAGE_CHARS = 4000


class SendMessageRequest(BaseModel):
    content: str = Field(min_length=1, max_length=MAX_MESSAGE_CHARS)

    @field_validator("content")
    @classmethod
    def not_blank(cls, content: str) -> str:
        if not content.strip():
            raise ValueError("Message must not be blank.")
        return content


class ConversationSummary(BaseModel):
    conversation_id: int
    title: str
    archived: bool
    messages_count: int

    @classmethod
    def from_domain(cls, conversation: Conversation) -> "ConversationSummary":
        return cls(
            conversation_id=conversation.conversation_id,
            title=conversation.title,
            archived=conversation.archived,
            messages_count=conversation.messages_count,
        )


class ConversationResponse(ConversationSummary):
    interactions: list[InteractionResponse]

    @classmethod
    def from_domain(cls, conversation: Conversation) -> "ConversationResponse":
        return cls(
            conversation_id=conversation.conversation_id,
            title=conversation.title,
            archived=conversation.archived,
            messages_count=conversation.messages_count,
            interactions=[
                InteractionResponse.model_validate(
                    conversation.messages[key].model_dump()
                )
                for key in sorted(conversation.messages)
            ],
        )
