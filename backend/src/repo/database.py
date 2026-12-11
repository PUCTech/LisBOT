from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[3]
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = os.environ["DATABASE_URL"]
# The Supabase requires SSL. A local Postgres (or the one in docker compose)
# usually has none: set DB_SSLMODE=disable for it.
DB_SSLMODE = os.environ.get("DB_SSLMODE", "require")

engine = create_engine(
    DATABASE_URL,
    connect_args={"sslmode": DB_SSLMODE}
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False
)