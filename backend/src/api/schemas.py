"""Request and response bodies of the HTTP API.

Kept apart from src.domain so the API never exposes internal fields
(such as the user's password hash) by accident.
"""
import base64
import binascii
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

from src.domain.ConversationDomain import Conversation
from src.domain.ImageDomain import Image
from src.service.latexCleaner import remove_latex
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

    @model_validator(mode="after")
    def plain_answer(self) -> "MessageResponse":
        # Answers saved before the LaTeX cleanup (chatService) still had $n$: clean them on the way out.
        if self.role == MessageRole.MODEL:
            self.content = remove_latex(self.content)
        return self


class InteractionResponse(BaseModel):
    question: MessageResponse
    answer: MessageResponse | None = None


# Long enough for a full exercise statement plus the student's pseudocode;
# the cap stops one request from spending the Gemini quota.
MAX_MESSAGE_CHARS = 4000


# A phone photo, after the front shrinks it, is well under this; Gemini accepts up to 20 MB inline.
# The same cap holds for a PDF.
MAX_IMAGE_BYTES = 5 * 1024 * 1024

# What each format's file starts with, so a renamed file of another kind is refused.
_IMAGE_SIGNATURES = {
    "image/png": lambda data: data.startswith(b"\x89PNG\r\n\x1a\n"),
    "image/jpeg": lambda data: data.startswith(b"\xff\xd8\xff"),
    "image/webp": lambda data: data[:4] == b"RIFF" and data[8:12] == b"WEBP",
    "application/pdf": lambda data: data.startswith(b"%PDF-"),
}


class ImageRequest(BaseModel):
    """A file attached to the question: an image or a PDF. The field keeps the name `image`
    so older fronts keep working."""

    mime_type: Literal["image/png", "image/jpeg", "image/webp", "application/pdf"]
    # Base64, without the "data:...;base64," prefix.
    data: str = Field(max_length=MAX_IMAGE_BYTES * 4 // 3 + 4)

    def to_domain(self) -> Image:
        return Image(data=base64.b64decode(self.data), mime_type=self.mime_type)

    @model_validator(mode="after")
    def valid_image(self) -> "ImageRequest":
        try:
            data = base64.b64decode(self.data, validate=True)
        except (binascii.Error, ValueError):
            raise ValueError("File data must be base64.")
        if not data:
            raise ValueError("File is empty.")
        if len(data) > MAX_IMAGE_BYTES:
            raise ValueError("File is larger than 5 MB.")
        if not _IMAGE_SIGNATURES[self.mime_type](data):
            raise ValueError(f"File is not a valid {self.mime_type}.")
        return self


class SendMessageRequest(BaseModel):
    # May be empty when a file is attached: the file is the question.
    content: str = Field(default="", max_length=MAX_MESSAGE_CHARS)
    image: ImageRequest | None = None

    @model_validator(mode="after")
    def not_blank(self) -> "SendMessageRequest":
        if not self.content.strip() and self.image is None:
            raise ValueError("Message must not be blank.")
        return self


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
