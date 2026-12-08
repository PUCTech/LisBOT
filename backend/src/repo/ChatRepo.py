from src.repo.database import SessionLocal
from src.domain.ConversationDomain import Conversation, ConversationSummary
from src.models.ConversationModel import ConversationModel
from src.models.MessageModel import MessageModel
from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole
from sqlalchemy import func


class ChatRepo:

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
                conversation_id=conversation_model.conversation_id,
                user_id=conversation_model.user_id,
                title=conversation_model.title,
                archived=conversation_model.archived,
                messages=messages
            )

    def get_user_conversations(self, user_id: int) -> list[Conversation]:
        with SessionLocal() as db:
            conversations = (
                db.query(ConversationModel)
                .filter(ConversationModel.user_id == user_id)
                .all()
            )
            result = []
            conversation_ids = [
                conversation.conversation_id
                for conversation in conversations
            ]
        for conversation_id in conversation_ids:
            conversation = self.get_conversation(conversation_id)
            result.append(conversation)
        return result

    def get_user_conversation_summaries(self, user_id: int) -> list[ConversationSummary]:
        """Lists a user's conversations without loading their messages, in one query."""
        # One interaction per user message, matching Conversation.messages_count.
        question_count = func.count(MessageModel.position).filter(
            MessageModel.role == str(MessageRole.USER.value)
        )

        with SessionLocal() as db:
            rows = (
                db.query(ConversationModel, question_count)
                .outerjoin(
                    MessageModel,
                    MessageModel.conversation_id == ConversationModel.conversation_id
                )
                .filter(ConversationModel.user_id == user_id)
                .group_by(ConversationModel.conversation_id)
                .order_by(ConversationModel.conversation_id)
                .all()
            )

            return [
                ConversationSummary(
                    conversation_id=conversation.conversation_id,
                    user_id=conversation.user_id,
                    title=conversation.title,
                    archived=conversation.archived,
                    messages_count=count
                )
                for conversation, count in rows
            ]

    def add_interaction(self, conversation_id: int, interaction: Interaction):
        with SessionLocal.begin() as db:
            conversation = db.get(ConversationModel, conversation_id)

            if conversation is None:
                raise ValueError("Conversation not found.")
            last_position = (
                db.query(func.max(MessageModel.position))
                .filter(MessageModel.conversation_id == conversation_id)
                .scalar()
            )

            next_position = 0 if last_position is None else last_position + 1
            question_model = MessageModel(
                conversation_id=conversation_id,
                position=next_position,
                content=interaction.question.content,
                role=str(interaction.question.role.value)
            )

            db.add(question_model)
            if interaction.answer is not None:
                answer_model = MessageModel(
                    conversation_id=conversation_id,
                    position=next_position + 1,
                    content=interaction.answer.content,
                    role=str(interaction.answer.role.value)
                )

                db.add(answer_model)

    def archive_conversation(self, conversation_id: int):
        with SessionLocal.begin() as db:
            conversation = db.get(ConversationModel, conversation_id)
            if conversation is None:
                raise ValueError("Conversation not found.")
            conversation.archived = True