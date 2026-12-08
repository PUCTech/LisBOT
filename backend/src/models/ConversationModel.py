from sqlalchemy import BigInteger, Text, Boolean, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column

from .base import Base


class ConversationModel(Base):
    __tablename__ = "conversation"

    conversation_id: Mapped[int] = mapped_column(
        BigInteger,
        primary_key=True
    )

    title: Mapped[str] = mapped_column(
        Text,
        unique=True,
        nullable=False
    )

    archived: Mapped[bool] = mapped_column(
        Boolean,
        default=False
    )

    user_id: Mapped[int] = mapped_column(
        BigInteger,
        ForeignKey("users.id"),
        nullable=False
    )