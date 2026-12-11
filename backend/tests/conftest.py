import os
from dataclasses import dataclass, field

import pytest

# Must be set before src.core.config is imported. Doesn't override a value from the
# environment, and load_dotenv doesn't override this one.
os.environ.setdefault("JWT_SECRET", "test-secret-not-for-production-use-0123456789")

@pytest.fixture(autouse=True)
def _fresh_login_limiter():
    """Wrong-password counts kept in memory must not leak from one test to the next."""
    from src.core.loginLimiter import login_limiter

    login_limiter.clear()
    yield
    login_limiter.clear()


# The repo tests use the team's shared database. They rely on user 1 and
# conversation 1 already existing, and must leave everything else as they found it.
FIXTURE_CONVERSATION_ID = 1


@dataclass
class CreatedRows:
    users: list[int] = field(default_factory=list)
    conversations: list[int] = field(default_factory=list)


@pytest.fixture
def db_cleanup():
    """Collects the ids a test creates and deletes those rows afterwards, even if it fails.

    Usage: `db_cleanup.users.append(user_id)`, `db_cleanup.conversations.append(conversation_id)`.
    """
    created = CreatedRows()
    yield created

    # Imported here so tests that don't touch the database never load it.
    from sqlalchemy import delete, select

    from src.models import ConversationModel, MessageModel, UserModel
    from src.repo.database import SessionLocal

    with SessionLocal.begin() as db:
        conversation_ids = set(created.conversations)
        if created.users:
            # Also remove conversations belonging to users the test created.
            conversation_ids.update(
                db.scalars(
                    select(ConversationModel.conversation_id).where(
                        ConversationModel.user_id.in_(created.users)
                    )
                )
            )
        conversation_ids.discard(FIXTURE_CONVERSATION_ID)

        if conversation_ids:
            db.execute(delete(MessageModel).where(MessageModel.conversation_id.in_(conversation_ids)))
            db.execute(
                delete(ConversationModel).where(ConversationModel.conversation_id.in_(conversation_ids))
            )
        if created.users:
            db.execute(delete(UserModel).where(UserModel.id.in_(created.users)))


@pytest.fixture
def restore_fixture_conversation():
    """Puts conversation 1 back as it was: removes messages the test added, restores `archived`."""
    from sqlalchemy import delete, func, select

    from src.models import ConversationModel, MessageModel
    from src.repo.database import SessionLocal

    with SessionLocal() as db:
        last_position = db.scalar(
            select(func.max(MessageModel.position)).where(
                MessageModel.conversation_id == FIXTURE_CONVERSATION_ID
            )
        )
        was_archived = db.get(ConversationModel, FIXTURE_CONVERSATION_ID).archived

    yield

    with SessionLocal.begin() as db:
        added = MessageModel.conversation_id == FIXTURE_CONVERSATION_ID
        if last_position is not None:
            added = added & (MessageModel.position > last_position)
        db.execute(delete(MessageModel).where(added))
        db.get(ConversationModel, FIXTURE_CONVERSATION_ID).archived = was_archived
