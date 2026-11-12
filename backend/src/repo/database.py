from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy import create_engine, ForeignKey, Column, Integer, String, CHAR, Boolean, URL
import os
from pathlib import Path
from dotenv import load_dotenv

Base = declarative_base()

class ConversationModel(Base):
    __tablename__ = "Conversa"

    id_conversa = Column("ID_Conversa", Integer, primary_key=True)
    id_usuario = Column("ID_Usuario", Integer)
    titulo = Column("Titulo", String)
    arquivada = Column("Arquivada", Boolean)

    def __init__(self, id_conversa, id_usuario, titulo, arquivada):
        self.id_conversa = id_conversa
        self.id_usuario = id_usuario
        self.titulo = titulo
        self.arquivada = arquivada

    def __repr__(self):
        return f"({self.id_conversa}) {self.titulo} {self.arquivada} {self.id_usuario}"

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