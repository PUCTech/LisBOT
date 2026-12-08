from fastapi import APIRouter, HTTPException, status

from src.api.deps import ChatRepoDep, CurrentUser
from src.api.schemas import (
    ConversationResponse,
    ConversationSummary,
    CreateConversationRequest,
)
from src.domain.ConversationDomain import Conversation

router = APIRouter(prefix="/conversations", tags=["conversations"])


def _get_owned_conversation(chat_repo, conversation_id: int, user_id: int) -> Conversation:
    conversation = chat_repo.get_conversation(conversation_id)

    # 404 rather than 403 for someone else's conversation, so ids can't be probed.
    if conversation is None or conversation.user_id != user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conversation not found.")

    return conversation


@router.post("", response_model=ConversationResponse, status_code=status.HTTP_201_CREATED)
def create_conversation(body: CreateConversationRequest, current_user: CurrentUser, chat_repo: ChatRepoDep):
    conversation = Conversation(user_id=current_user.user_id, title=body.title, messages={})
    conversation.conversation_id = chat_repo.create_conversation(conversation)
    return ConversationResponse.from_domain(conversation)


@router.get("", response_model=list[ConversationSummary])
def list_conversations(current_user: CurrentUser, chat_repo: ChatRepoDep, include_archived: bool = False):
    conversations = chat_repo.get_user_conversation_summaries(current_user.user_id)
    return [
        ConversationSummary.model_validate(conversation.model_dump())
        for conversation in conversations
        if include_archived or not conversation.archived
    ]


@router.get("/{conversation_id}", response_model=ConversationResponse)
def get_conversation(conversation_id: int, current_user: CurrentUser, chat_repo: ChatRepoDep):
    conversation = _get_owned_conversation(chat_repo, conversation_id, current_user.user_id)
    return ConversationResponse.from_domain(conversation)


@router.patch("/{conversation_id}/archive", response_model=ConversationSummary)
def archive_conversation(conversation_id: int, current_user: CurrentUser, chat_repo: ChatRepoDep):
    conversation = _get_owned_conversation(chat_repo, conversation_id, current_user.user_id)
    chat_repo.archive_conversation(conversation_id)
    conversation.archived = True
    return ConversationSummary.from_domain(conversation)
