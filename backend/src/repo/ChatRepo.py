from src.repo.database import SessionLocal
from src.domain.ConversationDomain import Conversation
from src.models.ConversationModel import ConversationModel
from src.models.MessageModel import MessageModel
from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole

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
            db.flush()
            return conversation_model.conversation_id

    def get_conversation(self, conversation_id: int) -> Conversation | None:
        with SessionLocal() as db:
            conversation_model = db.get(
                ConversationModel,
                conversation_id
            )

            if conversation_model is None:
                return None

            message_models = (
                db.query(MessageModel)
                .filter(MessageModel.conversation_id == conversation_id)
                .order_by(MessageModel.position)
                .all()
            )

            messages = {}

            for message_model in message_models:
                message = Message(
                    role=MessageRole(int(message_model.role)),
                    content=message_model.content
                )

                if message.role == MessageRole.USER:
                    messages[len(messages)] = Interaction(
                        question=message
                    )

                elif message.role == MessageRole.MODEL:
                    if not messages:
                        raise ValueError(
                            "Model message without a preceding user message."
                        )

                    last_key = len(messages) - 1
                    interaction = messages[last_key]

                    messages[last_key] = Interaction(
                        question=interaction.question,
                        answer=message
                    )

            return Conversation(
                user_id=conversation_model.user_id,
                title=conversation_model.title,
                archived=conversation_model.archived,
                messages=messages
            )

    def close(self):
        self.db.close()