from sqlalchemy import text

from src.repo.database import engine


def test_db_connection():
    # Uses the app's own engine, so this checks the same connection settings the API uses.
    with engine.connect() as conn:
        version = conn.execute(text("SELECT version()")).scalar()

    assert version is not None
    assert "PostgreSQL" in version
