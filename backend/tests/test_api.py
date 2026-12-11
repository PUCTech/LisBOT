"""HTTP API tests. The repos are replaced with in-memory fakes, so no database is used."""
from datetime import datetime, timedelta, timezone

import jwt
import pytest
from fastapi.testclient import TestClient

from src.api.deps import get_chat_repo, get_user_repo
from src.core.config import JWT_ALGORITHM, JWT_SECRET
from src.domain.ConversationDomain import Conversation
from src.domain.ConversationDomain import ConversationSummary as DomainSummary
from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole
from src.domain.UserDomain import User
from src.main import app


class FakeUserRepo:
    def __init__(self):
        self.users: dict[int, User] = {}

    def create_user(self, user: User) -> int:
        if any(u.login == user.login for u in self.users.values()):
            raise ValueError("Login already in use.")
        user_id = len(self.users) + 1
        self.users[user_id] = User(user_id=user_id, login=user.login, password=user.password)
        return user_id

    def get_user(self, user_id: int) -> User | None:
        return self.users.get(user_id)

    def authenticate(self, login: str, password: str) -> User | None:
        for user in self.users.values():
            if user.login == login and user.password == password:
                return user
        return None

    def update_password(self, user_id: int, new_password: str):
        self.users[user_id].password = new_password


class FakeChatRepo:
    def __init__(self):
        self.conversations: dict[int, Conversation] = {}

    def create_conversation(self, conversation: Conversation) -> int:
        conversation_id = len(self.conversations) + 1
        self.conversations[conversation_id] = conversation.model_copy(
            update={"conversation_id": conversation_id}
        )
        return conversation_id

    def get_conversation(self, conversation_id: int) -> Conversation | None:
        conversation = self.conversations.get(conversation_id)
        return conversation.model_copy(deep=True) if conversation else None

    def get_user_conversation_summaries(self, user_id: int) -> list[DomainSummary]:
        return [
            DomainSummary(**c.model_dump(exclude={"messages"}), messages_count=c.messages_count)
            for c in self.conversations.values()
            if c.user_id == user_id
        ]

    def archive_conversation(self, conversation_id: int):
        self.conversations[conversation_id].archived = True


@pytest.fixture
def repos():
    user_repo, chat_repo = FakeUserRepo(), FakeChatRepo()
    app.dependency_overrides[get_user_repo] = lambda: user_repo
    app.dependency_overrides[get_chat_repo] = lambda: chat_repo
    yield user_repo, chat_repo
    app.dependency_overrides.clear()


@pytest.fixture
def client(repos):
    return TestClient(app)


def register_and_login(client, login="aluno_teste", password="senha_segura") -> dict:
    assert client.post("/auth/register", json={"login": login, "password": password}).status_code == 201
    token = client.post("/auth/login", json={"login": login, "password": password}).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


# ---------- health ----------

def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


# ---------- auth ----------

def test_register_returns_user_without_password(client):
    response = client.post("/auth/register", json={"login": "aluno_teste", "password": "senha_segura"})

    assert response.status_code == 201
    assert response.json() == {"user_id": 1, "login": "aluno_teste"}


def test_register_duplicate_login_is_409(client):
    body = {"login": "aluno_teste", "password": "senha_segura"}
    client.post("/auth/register", json=body)

    assert client.post("/auth/register", json=body).status_code == 409


@pytest.mark.parametrize("body", [
    {"login": "curto", "password": "senha_segura"},
    {"login": "Maiusculas", "password": "senha_segura"},
    {"login": "aluno_teste", "password": "curta"},
])
def test_register_invalid_input_is_422(client, body):
    assert client.post("/auth/register", json=body).status_code == 422


def test_login_wrong_password_is_401(client):
    register_and_login(client)

    response = client.post("/auth/login", json={"login": "aluno_teste", "password": "errada123"})

    assert response.status_code == 401


def test_login_unknown_user_is_401(client):
    response = client.post("/auth/login", json={"login": "ninguem_aqui", "password": "senha_segura"})

    assert response.status_code == 401


def test_me_returns_current_user(client):
    headers = register_and_login(client)

    assert client.get("/auth/me", headers=headers).json() == {"user_id": 1, "login": "aluno_teste"}


def test_me_without_token_is_401(client):
    assert client.get("/auth/me").status_code == 401


def test_me_with_bad_token_is_401(client):
    assert client.get("/auth/me", headers={"Authorization": "Bearer not-a-jwt"}).status_code == 401


def test_me_with_expired_token_is_401(client):
    register_and_login(client)
    expired = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        JWT_SECRET,
        algorithm=JWT_ALGORITHM,
    )

    assert client.get("/auth/me", headers={"Authorization": f"Bearer {expired}"}).status_code == 401


def test_token_for_deleted_user_is_401(client, repos):
    user_repo, _ = repos
    headers = register_and_login(client)
    user_repo.users.clear()

    assert client.get("/auth/me", headers=headers).status_code == 401


def test_change_password(client):
    headers = register_and_login(client)

    response = client.patch(
        "/auth/password",
        headers=headers,
        json={"current_password": "senha_segura", "new_password": "nova_senha_123"},
    )

    assert response.status_code == 204
    assert client.post("/auth/login", json={"login": "aluno_teste", "password": "nova_senha_123"}).status_code == 200
    assert client.post("/auth/login", json={"login": "aluno_teste", "password": "senha_segura"}).status_code == 401


def test_change_password_wrong_current_is_401(client):
    headers = register_and_login(client)

    response = client.patch(
        "/auth/password",
        headers=headers,
        json={"current_password": "errada123", "new_password": "nova_senha_123"},
    )

    assert response.status_code == 401


# ---------- conversations ----------

def test_conversation_routes_require_auth(client):
    assert client.get("/conversations").status_code == 401
    assert client.post("/conversations", json={"title": "x"}).status_code == 401
    assert client.get("/conversations/1").status_code == 401
    assert client.patch("/conversations/1/archive").status_code == 401


def test_create_and_get_conversation(client):
    headers = register_and_login(client)

    created = client.post("/conversations", headers=headers, json={"title": "Bubble sort"})

    assert created.status_code == 201
    body = created.json()
    assert body == {
        "conversation_id": 1,
        "title": "Bubble sort",
        "archived": False,
        "messages_count": 0,
        "interactions": [],
    }
    assert client.get("/conversations/1", headers=headers).json() == body


def test_create_conversation_empty_title_is_422(client):
    headers = register_and_login(client)

    assert client.post("/conversations", headers=headers, json={"title": ""}).status_code == 422


def test_get_conversation_returns_interactions_in_order(client, repos):
    _, chat_repo = repos
    headers = register_and_login(client)
    client.post("/conversations", headers=headers, json={"title": "Recursão"})
    chat_repo.conversations[1].messages = {
        1: Interaction(question=Message(role=MessageRole.USER, content="segunda")),
        0: Interaction(
            question=Message(role=MessageRole.USER, content="primeira"),
            answer=Message(role=MessageRole.MODEL, content="resposta"),
        ),
    }

    body = client.get("/conversations/1", headers=headers).json()

    assert body["messages_count"] == 2
    assert body["interactions"] == [
        {"question": {"role": 0, "content": "primeira"}, "answer": {"role": 1, "content": "resposta"}},
        {"question": {"role": 0, "content": "segunda"}, "answer": None},
    ]


def test_get_missing_conversation_is_404(client):
    headers = register_and_login(client)

    assert client.get("/conversations/99", headers=headers).status_code == 404


def test_cannot_access_other_users_conversation(client):
    owner = register_and_login(client, login="dono_conversa")
    intruder = register_and_login(client, login="outro_usuario")
    client.post("/conversations", headers=owner, json={"title": "Privada"})

    assert client.get("/conversations/1", headers=intruder).status_code == 404
    assert client.patch("/conversations/1/archive", headers=intruder).status_code == 404
    assert client.get("/conversations", headers=intruder).json() == []


def test_list_and_archive_conversations(client):
    headers = register_and_login(client)
    client.post("/conversations", headers=headers, json={"title": "Primeira"})
    client.post("/conversations", headers=headers, json={"title": "Segunda"})

    archived = client.patch("/conversations/1/archive", headers=headers)

    assert archived.status_code == 200
    assert archived.json()["archived"] is True
    assert [c["title"] for c in client.get("/conversations", headers=headers).json()] == ["Segunda"]
    assert [
        c["title"]
        for c in client.get("/conversations", headers=headers, params={"include_archived": True}).json()
    ] == ["Primeira", "Segunda"]


# ---------- login attempts limit ----------

def wrong_login(client, login="aluno_teste"):
    return client.post("/auth/login", json={"login": login, "password": "senha_errada"})


def test_login_blocked_after_too_many_wrong_passwords(client):
    register_and_login(client)
    for _ in range(5):
        assert wrong_login(client).status_code == 401

    response = wrong_login(client)

    assert response.status_code == 429
    assert 1 <= int(response.headers["Retry-After"]) <= 15 * 60


def test_blocked_login_is_refused_even_with_the_right_password(client):
    register_and_login(client)
    for _ in range(5):
        wrong_login(client)

    response = client.post("/auth/login", json={"login": "aluno_teste", "password": "senha_segura"})

    assert response.status_code == 429


def test_successful_login_clears_the_failures(client):
    register_and_login(client)
    for _ in range(4):
        wrong_login(client)
    register_and_login_again = client.post("/auth/login", json={"login": "aluno_teste", "password": "senha_segura"})
    assert register_and_login_again.status_code == 200

    for _ in range(4):
        assert wrong_login(client).status_code == 401


def test_block_is_per_login(client):
    register_and_login(client)
    register_and_login(client, login="outro_aluno")
    for _ in range(5):
        wrong_login(client)

    response = client.post("/auth/login", json={"login": "outro_aluno", "password": "senha_segura"})

    assert response.status_code == 200


def test_block_counts_the_login_without_case_or_spaces(client):
    for _ in range(5):
        wrong_login(client, login="aluno_teste")

    assert wrong_login(client, login="  ALUNO_teste ").status_code == 429
