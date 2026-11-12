from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy import create_engine, ForeignKey, Column, Integer, String, CHAR, Boolean

Base = declarative_base()

class ConversationModel(Base):
    __tablename__ = "Conversa"

    id_conversa = Column("ID_Conversa", Integer, primary_key=True)
    id_usuario = Column("ID_Usuario", Integer)
    titulo = Column("Titulo", String)
    arquivada = Column("Arquivada", Boolean)