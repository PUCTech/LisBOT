"""Tests for sending messages to Gemini. Repos and Gemini are replaced with fakes:
no database, no API key and no network are used."""
import pytest
from fastapi.testclient import TestClient
from src.service.geminiService import GeminiBlockedError, GeminiRequestError, GeminiUnavailableError
from google.genai import errors, types

from src.api.deps import get_chat_repo, get_chat_service, get_user_repo
from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole
from src.main import app
from src.service import chatService, geminiService
from src.service.geminiService import GeminiRequestError, GeminiUnavailableError
from test_api import FakeChatRepo, FakeUserRepo, register_and_login


class FakeChatRepoWithMessages(FakeChatRepo):
    def add_interaction(self, conversation_id: int, interaction: Interaction):
        messages = self.conversations[conversation_id].messages
        messages[len(messages)] = interaction


class FakeChatService:
    def __init__(self):
        self.calls: list[tuple[list[Interaction], str]] = []
        self.error: Exception | None = None

    def answer(self, history: list[Interaction], question: str) -> str:
        self.calls.append((history, question))
        if self.error:
            raise self.error
        return f"resposta para: {question}"


@pytest.fixture
def fakes():
    user_repo, chat_repo, chat_service = FakeUserRepo(), FakeChatRepoWithMessages(), FakeChatService()
    app.dependency_overrides[get_user_repo] = lambda: user_repo
    app.dependency_overrides[get_chat_repo] = lambda: chat_repo
    app.dependency_overrides[get_chat_service] = lambda: chat_service
    yield chat_repo, chat_service
    app.dependency_overrides.clear()


@pytest.fixture
def client(fakes):
    return TestClient(app)


@pytest.fixture
def headers(client):
    headers = register_and_login(client)
    assert client.post("/conversations", headers=headers, json={"title": "Busca binária"}).status_code == 201
    return headers


def send(client, headers, content, conversation_id=1):
    return client.post(f"/conversations/{conversation_id}/messages", headers=headers, json={"content": content})


# ---------- route ----------

def test_send_message_requires_auth(client):
    assert client.post("/conversations/1/messages", json={"content": "oi"}).status_code == 401


def test_send_message_returns_and_saves_the_interaction(client, headers, fakes):
    chat_repo, _ = fakes

    response = send(client, headers, "O que é busca binária?")

    assert response.status_code == 201
    expected = {
        "question": {"role": 0, "content": "O que é busca binária?"},
        "answer": {"role": 1, "content": "resposta para: O que é busca binária?"},
    }
    assert response.json() == expected
    assert client.get("/conversations/1", headers=headers).json()["interactions"] == [expected]


def test_previous_interactions_are_sent_as_history(client, headers, fakes):
    _, chat_service = fakes

    send(client, headers, "primeira")
    send(client, headers, "segunda")

    history, question = chat_service.calls[-1]
    assert question == "segunda"
    assert [interaction.question.content for interaction in history] == ["primeira"]


def test_send_to_someone_elses_conversation_is_404(client, headers):
    other = register_and_login(client, login="outro_aluno", password="senha_segura")

    assert send(client, other, "oi").status_code == 404


def test_send_to_missing_conversation_is_404(client, headers):
    assert send(client, headers, "oi", conversation_id=99).status_code == 404


@pytest.mark.parametrize("content", ["", "   ", "x" * 4001])
def test_invalid_message_is_422(client, headers, fakes, content):
    _, chat_service = fakes

    assert send(client, headers, content).status_code == 422
    assert chat_service.calls == []


def test_message_at_the_size_limit_is_accepted(client, headers):
    assert send(client, headers, "x" * 4000).status_code == 201


def test_send_to_archived_conversation_is_409(client, headers):
    client.patch("/conversations/1/archive", headers=headers)

    assert send(client, headers, "oi").status_code == 409


@pytest.mark.parametrize(
    ("error", "status_code"),
    [(GeminiUnavailableError("overloaded"), 503), (GeminiRequestError("quota exceeded: key AQ.secret"), 502)],
)
def test_gemini_failure_returns_generic_error_and_saves_nothing(client, headers, fakes, error, status_code):
    chat_repo, chat_service = fakes
    chat_service.error = error

    response = send(client, headers, "oi")

    assert response.status_code == status_code
    assert "AQ.secret" not in response.text and "quota" not in response.text
    assert chat_repo.conversations[1].messages == {}

def test_blocked_question_gets_a_refusal_that_is_saved(client, headers, fakes):
    chat_repo, chat_service = fakes
    chat_service.error = GeminiBlockedError("question blocked: SAFETY")

    response = send(client, headers, "pergunta ofensiva")

    assert response.status_code == 201
    assert response.json()["answer"]["content"] == chatService.BLOCKED_ANSWER
    assert chat_repo.conversations[1].messages[0].answer.content == chatService.BLOCKED_ANSWER

# ---------- chatService ----------

def test_chat_service_sends_methodology_and_alternating_roles(monkeypatch):
    sent = {}

    def fake_generate(contents, system_instruction):
        sent["contents"], sent["instruction"] = contents, system_instruction
        return "ok"

    monkeypatch.setattr(geminiService, "generate", fake_generate)
    history = [
        Interaction(
            question=Message(role=MessageRole.USER, content="p1"),
            answer=Message(role=MessageRole.MODEL, content="r1"),
        ),
        Interaction(question=Message(role=MessageRole.USER, content="sem resposta")),
    ]

    assert chatService.ChatService().answer(history, "p2") == "ok"
    assert [(c.role, c.parts[0].text) for c in sent["contents"]] == [
        ("user", "p1"), ("model", "r1"), ("user", "p2"),
    ]
    assert "LisBOT" in sent["instruction"]


def test_chat_service_limits_history(monkeypatch):
    sent = {}
    monkeypatch.setattr(geminiService, "generate", lambda contents, _: sent.setdefault("n", len(contents)) and "ok")
    history = [
        Interaction(
            question=Message(role=MessageRole.USER, content=f"p{i}"),
            answer=Message(role=MessageRole.MODEL, content=f"r{i}"),
        )
        for i in range(25)
    ]

    chatService.ChatService().answer(history, "nova")

    assert sent["n"] == 2 * chatService.MAX_HISTORY_INTERACTIONS + 1


# ---------- geminiService ----------

class _Response:
    def __init__(self, text, prompt_block=None, finish_reason=types.FinishReason.STOP):
        self.text = text
        self.prompt_feedback = (
            types.GenerateContentResponsePromptFeedback(block_reason=prompt_block) if prompt_block else None
        )
        self.candidates = [types.Candidate(finish_reason=finish_reason)]


class _FakeModels:
    def __init__(self, outcomes: dict):
        self.outcomes, self.tried = outcomes, []

    def generate_content(self, model, contents, config):
        self.tried.append(model)
        self.config = config
        outcome = self.outcomes[model]
        if isinstance(outcome, Exception):
            raise outcome
        return outcome if isinstance(outcome, _Response) else _Response(outcome)


def _use_fake_client(monkeypatch, outcomes):
    models = _FakeModels(outcomes)
    monkeypatch.setattr(geminiService, "_get_client", lambda: type("Client", (), {"models": models})())
    monkeypatch.setattr(geminiService, "GEMINI_MODELS", list(outcomes))
    return models


def _server_error():
    return errors.ServerError(503, {"error": {"code": 503, "message": "high demand", "status": "UNAVAILABLE"}})


def test_gemini_falls_back_to_the_next_model_when_overloaded(monkeypatch):
    models = _use_fake_client(monkeypatch, {"modelo-a": _server_error(), "modelo-b": "resposta"})

    assert geminiService.generate([], "instrução") == "resposta"
    assert models.tried == ["modelo-a", "modelo-b"]


def test_gemini_skips_empty_answers(monkeypatch):
    _use_fake_client(monkeypatch, {"modelo-a": "", "modelo-b": "resposta"})

    assert geminiService.generate([], "instrução") == "resposta"


def test_gemini_all_models_overloaded_raises_unavailable(monkeypatch):
    _use_fake_client(monkeypatch, {"modelo-a": _server_error(), "modelo-b": TimeoutError()})

    with pytest.raises(GeminiUnavailableError):
        geminiService.generate([], "instrução")


def test_gemini_client_error_stops_without_trying_other_models(monkeypatch):
    client_error = errors.ClientError(403, {"error": {"code": 403, "message": "bad key", "status": "PERMISSION_DENIED"}})
    models = _use_fake_client(monkeypatch, {"modelo-a": client_error, "modelo-b": "resposta"})

    with pytest.raises(GeminiRequestError):
        geminiService.generate([], "instrução")
    assert models.tried == ["modelo-a"]


def test_gemini_without_api_key_is_a_request_error(monkeypatch):
    monkeypatch.setattr(geminiService, "_client", None)
    monkeypatch.setattr(geminiService, "GEMINI_API_KEY", "")

    with pytest.raises(GeminiRequestError):
        geminiService.generate([], "instrução")


def test_gemini_sends_safety_settings(monkeypatch):
    models = _use_fake_client(monkeypatch, {"modelo-a": "resposta"})

    geminiService.generate([], "instrução")

    categories = {setting.category for setting in models.config.safety_settings}
    assert types.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT in categories
    assert all(
        setting.threshold == types.HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE
        for setting in models.config.safety_settings
    )


@pytest.mark.parametrize(
    "blocked",
    [
        _Response(None, prompt_block=types.BlockedReason.SAFETY),
        _Response(None, finish_reason=types.FinishReason.SAFETY),
        _Response(None, finish_reason=types.FinishReason.PROHIBITED_CONTENT),
    ],
)
def test_gemini_blocked_raises_without_trying_other_models(monkeypatch, blocked):
    models = _use_fake_client(monkeypatch, {"modelo-a": blocked, "modelo-b": "resposta"})

    with pytest.raises(GeminiBlockedError):
        geminiService.generate([], "instrução")
    assert models.tried == ["modelo-a"]