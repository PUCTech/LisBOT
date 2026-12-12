"""Tests for sending messages to Gemini. Repos and Gemini are replaced with fakes:
no database, no API key and no network are used."""
import base64

import httpx
import pytest
from fastapi.testclient import TestClient
from google.genai import errors

from src.api.deps import get_chat_repo, get_chat_service, get_user_repo
from src.domain.ImageDomain import Image
from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole
from src.main import app
from src.service import chatService, geminiService, guardService
from src.service.geminiService import GeminiRequestError, GeminiTimeoutError, GeminiUnavailableError
from test_api import FakeChatRepo, FakeUserRepo, register_and_login


class FakeChatRepoWithMessages(FakeChatRepo):
    def add_interaction(self, conversation_id: int, interaction: Interaction):
        messages = self.conversations[conversation_id].messages
        messages[len(messages)] = interaction


class FakeChatService:
    def __init__(self):
        self.calls: list[tuple[list[Interaction], str]] = []
        self.images: list[Image | None] = []
        self.error: Exception | None = None

    def answer(self, history: list[Interaction], question: str, image: Image | None = None) -> str:
        self.calls.append((history, question))
        self.images.append(image)
        if self.error:
            raise self.error
        return f"resposta para: {question}"

@pytest.fixture(autouse=True)
def no_scope_check(monkeypatch):
    # The scope check would call Google for real when the .env has a key; it has its own tests.
    monkeypatch.setattr(guardService, "is_in_scope", lambda *args: True)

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
    [
        (GeminiUnavailableError("overloaded"), 503),
        (GeminiTimeoutError("no model answered in time"), 504),
        (GeminiRequestError("quota exceeded: key AQ.secret"), 502),
    ],
)
def test_gemini_failure_returns_generic_error_and_saves_nothing(client, headers, fakes, error, status_code):
    chat_repo, chat_service = fakes
    chat_service.error = error

    response = send(client, headers, "oi")

    assert response.status_code == status_code
    assert "AQ.secret" not in response.text and "quota" not in response.text
    assert chat_repo.conversations[1].messages == {}


# ---------- images ----------

PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 32
PDF = b"%PDF-1.7\n" + b"\x00" * 32


def image_body(data=PNG, mime_type="image/png", content=""):
    return {"content": content, "image": {"mime_type": mime_type, "data": base64.b64encode(data).decode()}}


def send_image(client, headers, body):
    return client.post("/conversations/1/messages", headers=headers, json=body)


def test_image_with_text_goes_to_gemini_and_only_the_text_is_saved(client, headers, fakes):
    chat_repo, chat_service = fakes

    response = send_image(client, headers, image_body(content="Onde está o erro?"))

    assert response.status_code == 201
    assert chat_service.images == [Image(data=PNG, mime_type="image/png")]
    assert chat_service.calls[-1][1] == "Onde está o erro?"
    assert chat_repo.conversations[1].messages[0].question.content == "Onde está o erro?"


def test_image_without_text_is_accepted_and_saved_as_a_placeholder(client, headers, fakes):
    chat_repo, chat_service = fakes

    response = send_image(client, headers, image_body(JPEG, "image/jpeg"))

    assert response.status_code == 201
    assert chat_service.calls[-1][1] == ""
    assert chat_repo.conversations[1].messages[0].question.content == "[imagem]"


@pytest.mark.parametrize(
    "body",
    [
        image_body(mime_type="image/gif"),                                   # format we don't accept
        image_body(JPEG, "image/png"),                                       # content doesn't match the type
        image_body(PNG, "application/pdf"),                                  # a PNG sent as PDF
        image_body(PDF, "image/png"),                                        # a PDF sent as PNG
        image_body(b"", "image/png"),                                        # empty
        {"content": "", "image": {"mime_type": "image/png", "data": "@@não é base64@@"}},
        image_body(b"\x89PNG\r\n\x1a\n" + b"\x00" * (5 * 1024 * 1024)),    # over 5 MB
    ],
    ids=["gif", "mismatch", "png-as-pdf", "pdf-as-png", "empty", "not-base64", "too-big"],
)
def test_invalid_image_is_422_and_gemini_is_not_called(client, headers, fakes, body):
    _, chat_service = fakes

    assert send_image(client, headers, body).status_code == 422
    assert chat_service.calls == []


def test_chat_service_sends_the_image_before_the_text(monkeypatch):
    sent = {}
    monkeypatch.setattr(geminiService, "generate", lambda contents, *_: sent.setdefault("contents", contents) and "ok")

    chatService.ChatService().answer([], "Corrige?", Image(data=PNG, mime_type="image/png"))

    last = sent["contents"][-1]
    assert last.role == "user"
    assert last.parts[0].inline_data.data == PNG and last.parts[0].inline_data.mime_type == "image/png"
    assert last.parts[1].text == "Corrige?"


def test_chat_service_image_only_sends_no_empty_text(monkeypatch):
    sent = {}
    monkeypatch.setattr(geminiService, "generate", lambda contents, *_: sent.setdefault("contents", contents) and "ok")

    chatService.ChatService().answer([], "", Image(data=PNG, mime_type="image/png"))

    assert len(sent["contents"][-1].parts) == 1


# ---------- chatService ----------

def test_chat_service_sends_methodology_and_alternating_roles(monkeypatch):
    sent = {}

    def fake_generate(contents, system_instruction, deadline=None):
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
    monkeypatch.setattr(geminiService, "generate", lambda contents, *_: sent.setdefault("n", len(contents)) and "ok")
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
    def __init__(self, text):
        self.text = text


class _FakeModels:
    def __init__(self, outcomes: dict):
        self.outcomes, self.tried, self.timeouts = outcomes, [], []

    def generate_content(self, model, contents, config):
        self.tried.append(model)
        self.timeouts.append(config.http_options.timeout)
        outcome = self.outcomes[model]
        if callable(outcome):
            outcome = outcome()
        if isinstance(outcome, Exception):
            raise outcome
        return _Response(outcome)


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


def test_gemini_all_models_overloaded_raises_unavailable_not_timeout(monkeypatch):
    _use_fake_client(monkeypatch, {"modelo-a": _server_error(), "modelo-b": _server_error()})

    with pytest.raises(GeminiUnavailableError) as raised:
        geminiService.generate([], "instrução")
    assert not isinstance(raised.value, GeminiTimeoutError)


def _deadline_error():
    return errors.ServerError(504, {"error": {"code": 504, "message": "Deadline expired", "status": "DEADLINE_EXCEEDED"}})


@pytest.mark.parametrize("timeout", [_deadline_error, httpx.ReadTimeout, TimeoutError])
def test_gemini_a_model_running_out_of_time_raises_timeout(monkeypatch, timeout):
    # Even with another model overloaded: the student waited because of the time, not the 503.
    error = timeout("timed out") if timeout is not _deadline_error else timeout()
    _use_fake_client(monkeypatch, {"modelo-a": error, "modelo-b": _server_error()})

    with pytest.raises(GeminiTimeoutError):
        geminiService.generate([], "instrução")


def test_gemini_client_error_stops_without_trying_other_models(monkeypatch):
    client_error = errors.ClientError(403, {"error": {"code": 403, "message": "bad key", "status": "PERMISSION_DENIED"}})
    models = _use_fake_client(monkeypatch, {"modelo-a": client_error, "modelo-b": "resposta"})

    with pytest.raises(GeminiRequestError):
        geminiService.generate([], "instrução")
    assert models.tried == ["modelo-a"]


def _quota_error():
    return errors.ClientError(429, {"error": {"code": 429, "message": "quota", "status": "RESOURCE_EXHAUSTED"}})


def test_gemini_out_of_quota_falls_back_to_the_next_model(monkeypatch):
    # The free tier's quota is per model: one used up must not take the bot down.
    models = _use_fake_client(monkeypatch, {"modelo-a": _quota_error(), "modelo-b": "resposta"})

    assert geminiService.generate([], "instrução") == "resposta"
    assert models.tried == ["modelo-a", "modelo-b"]


def test_gemini_all_models_out_of_quota_raises_unavailable(monkeypatch):
    _use_fake_client(monkeypatch, {"modelo-a": _quota_error(), "modelo-b": _quota_error()})

    with pytest.raises(GeminiUnavailableError):
        geminiService.generate([], "instrução")


class _Clock:
    """Stands in for time.monotonic; a fake model advances it to simulate a slow answer."""

    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now

    def slow(self, seconds, outcome):
        def run():
            self.now += seconds
            return outcome
        return run


def test_gemini_calls_share_one_deadline(monkeypatch):
    clock = _Clock()
    monkeypatch.setattr(geminiService.time, "monotonic", clock)
    monkeypatch.setattr(geminiService, "GEMINI_TIMEOUT_MS", 30000)
    monkeypatch.setattr(geminiService, "GEMINI_DEADLINE_MS", 50000)
    models = _use_fake_client(monkeypatch, {
        "modelo-a": clock.slow(30, TimeoutError()),
        "modelo-b": clock.slow(18, TimeoutError()),
        "modelo-c": "resposta",
    })

    # a gets the full per-call limit, b only what is left (20 s); c, with 2 s left, isn't tried.
    with pytest.raises(GeminiTimeoutError):
        geminiService.generate([], "instrução")
    assert models.tried == ["modelo-a", "modelo-b"]
    assert models.timeouts == [30000, 20000]


def test_gemini_skips_a_model_with_under_10s_left(monkeypatch):
    # Google refuses a deadline under 10 s: such a call would fail with 400, not answer.
    clock = _Clock()
    monkeypatch.setattr(geminiService.time, "monotonic", clock)
    monkeypatch.setattr(geminiService, "GEMINI_TIMEOUT_MS", 30000)
    monkeypatch.setattr(geminiService, "GEMINI_DEADLINE_MS", 50000)
    models = _use_fake_client(monkeypatch, {
        "modelo-a": clock.slow(30, TimeoutError()),
        "modelo-b": clock.slow(12, TimeoutError()),
        "modelo-c": "resposta",
    })

    with pytest.raises(GeminiUnavailableError):
        geminiService.generate([], "instrução")
    assert models.tried == ["modelo-a", "modelo-b"]  # c would have had 8 s


def test_gemini_deadline_can_come_from_the_caller(monkeypatch):
    clock = _Clock()
    clock.now = 100.0
    monkeypatch.setattr(geminiService.time, "monotonic", clock)
    monkeypatch.setattr(geminiService, "GEMINI_TIMEOUT_MS", 30000)
    models = _use_fake_client(monkeypatch, {"modelo-a": "resposta"})

    assert geminiService.generate([], "instrução", deadline=125.0) == "resposta"
    assert models.timeouts == [25000]


def test_gemini_without_api_key_is_a_request_error(monkeypatch):
    monkeypatch.setattr(geminiService, "_client", None)
    monkeypatch.setattr(geminiService, "GEMINI_API_KEY", "")

    with pytest.raises(GeminiRequestError):
        geminiService.generate([], "instrução")


# ---------- PDFs ----------

def test_pdf_with_text_goes_to_gemini_and_only_the_text_is_saved(client, headers, fakes):
    chat_repo, chat_service = fakes

    response = send_image(client, headers, image_body(PDF, "application/pdf", "Resolve o exercício 2"))

    assert response.status_code == 201
    assert chat_service.images == [Image(data=PDF, mime_type="application/pdf")]
    assert chat_repo.conversations[1].messages[0].question.content == "Resolve o exercício 2"


def test_pdf_without_text_is_saved_as_its_own_placeholder(client, headers, fakes):
    chat_repo, _ = fakes

    response = send_image(client, headers, image_body(PDF, "application/pdf"))

    assert response.status_code == 201
    assert chat_repo.conversations[1].messages[0].question.content == "[pdf]"


def test_chat_service_sends_the_pdf_to_gemini(monkeypatch):
    sent = {}
    monkeypatch.setattr(geminiService, "generate", lambda contents, *_: sent.setdefault("contents", contents) and "ok")

    chatService.ChatService().answer([], "Qual exercício?", Image(data=PDF, mime_type="application/pdf"))

    first = sent["contents"][-1].parts[0]
    assert first.inline_data.data == PDF and first.inline_data.mime_type == "application/pdf"


# ---------- LaTeX ----------

def test_saved_answers_with_latex_come_back_plain(client, headers, fakes):
    chat_repo, _ = fakes
    from src.domain.InteractionDomain import Interaction
    from src.domain.MessageDomain import Message, MessageRole
    chat_repo.add_interaction(1, Interaction(
        question=Message(role=MessageRole.USER, content="quanto custa $n$?"),
        answer=Message(role=MessageRole.MODEL, content="Use $n \\ge 0$."),
    ))

    body = client.get("/conversations/1", headers=headers).json()

    interaction = body["interactions"][-1]
    assert interaction["answer"]["content"] == "Use `n ≥ 0`."
    assert interaction["question"]["content"] == "quanto custa $n$?"  # the student's text is kept as typed


def test_chat_service_removes_latex_from_the_answer(monkeypatch):
    monkeypatch.setattr(geminiService, "generate", lambda *_: "Leia $n$ com $n \\ge 1$.")

    assert chatService.ChatService().answer([], "como leio n?") == "Leia `n` com `n ≥ 1`."
