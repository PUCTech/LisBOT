from sqlalchemy import BigInteger, Text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base


class MessageModel(Base):
    __tablename__ = "messages"

    conversation_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("conversation.conversation_id"),
        primary_key=True
    )

    position: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    content: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )

    role: Mapped[str] = mapped_column(
        Text,
        nullable=False
    )