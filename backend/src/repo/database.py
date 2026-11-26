from sqlalchemy.orm import sessionmaker
from sqlalchemy import create_engine, ForeignKey, Column, Integer, String, CHAR, Boolean, URL
import os
from pathlib import Path
from dotenv import load_dotenv
from ..models.base import Base

BASE_DIR = Path(__file__).resolve().parents[3]
load_dotenv(BASE_DIR / ".env")

DATABASE_URL = URL.create(
    drivername="postgresql+psycopg",
    username=os.environ["DB_USER"],
    password=os.environ["DB_PASSWORD"],
    host=os.environ["DB_HOST"],
    port=int(os.environ["DB_PORT"]),
    database=os.environ["DB_NAME"],
)
engine = create_engine(DATABASE_URL)
print(Base.metadata.tables.keys())