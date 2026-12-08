from uuid import uuid4
from src.repo.ChatRepo import ChatRepo
from src.domain.ConversationDomain import Conversation
from src.repo.database import SessionLocal
from src.models.ConversationModel import ConversationModel
from src.domain.MessageDomain import Message, MessageRole
from src.domain.InteractionDomain import Interaction


def test_create_conversation(db_cleanup):

    user_id = 1

    conversation = Conversation(
        user_id=user_id,
        title=f"Teste {uuid4()}",
        messages={}
    )

    repo = ChatRepo()

    conversation_id = repo.create_conversation(conversation)
    db_cleanup.conversations.append(conversation_id)

    print(f"Conversation ID: {conversation_id}")

    with SessionLocal() as db:
        saved_conversation = db.get(
            ConversationModel,
            conversation_id
        )

        assert saved_conversation is not None
        assert saved_conversation.user_id == user_id

    print("Teste concluído com sucesso!")

def test_get_conversation():

    repo = ChatRepo()

    conversation = repo.get_conversation(1)

    assert conversation is not None
    assert conversation.conversation_id == 1
    assert conversation.user_id == 1
    assert conversation.title is not None

    print("Conversa recuperada com sucesso!")
    print(conversation)

def test_add_interaction(restore_fixture_conversation):
    repo = ChatRepo()

    interaction = Interaction(
        question=Message(
            role=MessageRole.USER,
            content="Olá, LisBOT!"
        ),
        answer=Message(
            role=MessageRole.MODEL,
            content="Olá! Como posso ajudar?"
        )
    )

    repo.add_interaction(
        conversation_id=1,
        interaction=interaction
    )

    conversation = repo.get_conversation(1)

    assert conversation is not None
    assert len(conversation.messages) > 0

    print(conversation.messages)
    print("Teste concluído com sucesso!")

def test_get_user_conversations():
    repo = ChatRepo()

    conversations = repo.get_user_conversations(user_id=1)

    for conversation in conversations:
        print(conversation.title)
        print(conversation.messages)

    print(f"Total de conversas: {len(conversations)}")

    assert isinstance(conversations, list)
    assert all(c.user_id == 1 for c in conversations)
    assert all(c.conversation_id is not None for c in conversations)

    print("Teste concluído com sucesso!")

def test_get_user_conversation_summaries(db_cleanup):
    repo = ChatRepo()
    conversation_id = repo.create_conversation(
        Conversation(user_id=1, title=f"Resumo {uuid4()}", messages={})
    )
    db_cleanup.conversations.append(conversation_id)
    repo.add_interaction(conversation_id, Interaction(
        question=Message(role=MessageRole.USER, content="pergunta 1"),
        answer=Message(role=MessageRole.MODEL, content="resposta 1")
    ))
    repo.add_interaction(conversation_id, Interaction(
        question=Message(role=MessageRole.USER, content="pergunta 2")
    ))

    summaries = repo.get_user_conversation_summaries(user_id=1)

    assert all(s.user_id == 1 for s in summaries)
    summary = next(s for s in summaries if s.conversation_id == conversation_id)
    assert summary.messages_count == 2
    # Must agree with the full conversation for every listed conversation.
    for s in summaries:
        assert s.messages_count == repo.get_conversation(s.conversation_id).messages_count


def test_same_title_allowed_twice(db_cleanup):
    repo = ChatRepo()
    title = f"Repetido {uuid4()}"

    first = repo.create_conversation(Conversation(user_id=1, title=title, messages={}))
    second = repo.create_conversation(Conversation(user_id=1, title=title, messages={}))
    db_cleanup.conversations += [first, second]

    assert first != second


def test_archive_conversation(restore_fixture_conversation):
    repo = ChatRepo()

    repo.archive_conversation(conversation_id=1)

    conversation = repo.get_conversation(1)

    assert conversation is not None
    assert conversation.archived is True

    print("Conversa arquivada com sucesso!")

if __name__ == "__main__":
    pass