from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from src.core.security import decode_access_token
from src.domain.UserDomain import User
from src.repo.ChatRepo import ChatRepo
from src.repo.UserRepo import UserRepo
from src.service.chatService import ChatService


def get_user_repo() -> UserRepo:
    return UserRepo()


def get_chat_repo() -> ChatRepo:
    return ChatRepo()


def get_chat_service() -> ChatService:
    return ChatService()


UserRepoDep = Annotated[UserRepo, Depends(get_user_repo)]
ChatRepoDep = Annotated[ChatRepo, Depends(get_chat_repo)]
ChatServiceDep = Annotated[ChatService, Depends(get_chat_service)]

_bearer = HTTPBearer(auto_error=False)


def get_current_user(
    user_repo: UserRepoDep,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> User:
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or missing authentication token.",
        headers={"WWW-Authenticate": "Bearer"},
    )

    if credentials is None:
        raise unauthorized

    user_id = decode_access_token(credentials.credentials)
    if user_id is None:
        raise unauthorized

    # The token may outlive the account, so check the user still exists.
    user = user_repo.get_user(user_id)
    if user is None:
        raise unauthorized

    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
