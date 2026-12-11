from fastapi import APIRouter, HTTPException, status

from src.api.deps import CurrentUser, UserRepoDep
from src.api.schemas import (
    ChangePasswordRequest,
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)
from src.core.loginLimiter import login_limiter
from src.core.security import create_access_token
from src.domain.UserDomain import User

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(body: RegisterRequest, user_repo: UserRepoDep):
    try:
        user_id = user_repo.create_user(User(login=body.login, password=body.password))
    except ValueError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Login already in use.")

    return UserResponse(user_id=user_id, login=body.login)


@router.post("/login", response_model=TokenResponse)
def login(body: LoginRequest, user_repo: UserRepoDep):
    # Checked before the password: a blocked login gets 429 even with the right
    # password, so whoever is guessing can't tell when a guess was right.
    retry_after = login_limiter.retry_after(body.login)
    if retry_after:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many failed attempts. Try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    user = user_repo.authenticate(body.login, body.password)
    if user is None:
        login_limiter.record_failure(body.login)
        # Same message for unknown login and wrong password.
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Invalid login or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    login_limiter.reset(body.login)
    return TokenResponse(access_token=create_access_token(user.user_id))


@router.get("/me", response_model=UserResponse)
def me(current_user: CurrentUser):
    return UserResponse.from_domain(current_user)


@router.patch("/password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(body: ChangePasswordRequest, current_user: CurrentUser, user_repo: UserRepoDep):
    if user_repo.authenticate(current_user.login, body.current_password) is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Current password is incorrect.")

    user_repo.update_password(current_user.user_id, body.new_password)
