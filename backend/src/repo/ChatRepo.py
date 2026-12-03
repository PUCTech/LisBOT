from ..domain.ConversationDomain import Conversation
from ..domain.UserDomain import User
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from src.repo.database import SessionLocal
from src.domain.ConversationDomain import Conversation
from src.models.ConversationModel import ConversationModel

class ChatRepo:

    def __init__(self):
        self.db = SessionLocal()

    def create_conversation(self, conversation: Conversation):
        with SessionLocal.begin() as db:
            conversation_model = ConversationModel(
                title=conversation.title,
                archived=conversation.archived,
                user_id=conversation.user_id
            )

            db.add(conversation_model)
    def close(self):
        self.db.close()