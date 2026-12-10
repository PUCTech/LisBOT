from fastapi import APIRouter, HTTPException, status

from src.api.deps import ChatRepoDep, ChatServiceDep, CurrentUser
from src.api.routes.conversations import _get_owned_conversation
from src.api.schemas import InteractionResponse, SendMessageRequest
from src.domain.InteractionDomain import Interaction
from src.domain.MessageDomain import Message, MessageRole
from src.service.chatService import BLOCKED_ANSWER
from src.service.geminiService import GeminiBlockedError, GeminiRequestError, GeminiUnavailableError

router = APIRouter(prefix="/conversations", tags=["messages"])


@router.post(
    "/{conversation_id}/messages",
    response_model=InteractionResponse,
    status_code=status.HTTP_201_CREATED,
)
def send_message(
    conversation_id: int,
    body: SendMessageRequest,
    current_user: CurrentUser,
    chat_repo: ChatRepoDep,
    chat_service: ChatServiceDep,
):
    conversation = _get_owned_conversation(chat_repo, conversation_id, current_user.user_id)
    if conversation.archived:
        raise HTTPException(status.HTTP_409_CONFLICT, "Conversation is archived.")

    history = [conversation.messages[key] for key in sorted(conversation.messages)]

    # Nothing is saved when Gemini fails, so the student can simply send the question again.
    # The details of the failure go to the server log, never to the student.
    try:
        answer = chat_service.answer(history, body.content)
    except GeminiBlockedError:
        # A refusal is a normal answer for the student, so it is saved like any other.
        answer = BLOCKED_ANSWER
    except GeminiUnavailableError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "The assistant is busy right now. Try again in a few seconds.",
        )
    except GeminiRequestError:
        raise HTTPException(
            status.HTTP_502_BAD_GATEWAY,
            "The assistant could not answer right now. Try again later.",
        )

    interaction = Interaction(
        question=Message(role=MessageRole.USER, content=body.content),
        answer=Message(role=MessageRole.MODEL, content=answer),
    )
    chat_repo.add_interaction(conversation_id, interaction)

    return InteractionResponse.model_validate(interaction.model_dump())
