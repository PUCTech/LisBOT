from uuid import uuid4

import pytest
from pydantic import ValidationError

from src.repo.UserRepo import UserRepo, password_hasher
from src.domain.UserDomain import User


def new_login() -> str:
    return f"test_{uuid4().hex[:10]}"


def test_create_user(db_cleanup):
    repo = UserRepo()
    login = new_login()

    user_id = repo.create_user(User(login=login, password="senha_secreta"))
    db_cleanup.users.append(user_id)

    saved_user = repo.get_user(user_id)

    assert saved_user is not None
    assert saved_user.user_id == user_id
    assert saved_user.login == login
    assert saved_user.password != "senha_secreta"
    assert password_hasher.verify(saved_user.password, "senha_secreta")


def test_get_user_by_login(db_cleanup):
    repo = UserRepo()
    login = new_login()

    user_id = repo.create_user(User(login=login, password="senha_secreta"))
    db_cleanup.users.append(user_id)

    user = repo.get_user_by_login(login)

    assert user is not None
    assert user.user_id == user_id


def test_create_user_duplicate_login(db_cleanup):
    repo = UserRepo()
    login = new_login()

    db_cleanup.users.append(repo.create_user(User(login=login, password="senha_secreta")))

    with pytest.raises(ValueError, match="Login already in use"):
        repo.create_user(User(login=login, password="outra_senha"))


def test_get_missing_user():
    repo = UserRepo()

    assert repo.get_user_by_login(new_login()) is None


def test_authenticate(db_cleanup):
    repo = UserRepo()
    login = new_login()

    user_id = repo.create_user(User(login=login, password="senha_secreta"))
    db_cleanup.users.append(user_id)

    user = repo.authenticate(login, "senha_secreta")

    assert user is not None
    assert user.user_id == user_id


def test_authenticate_wrong_password(db_cleanup):
    repo = UserRepo()
    login = new_login()

    db_cleanup.users.append(repo.create_user(User(login=login, password="senha_secreta")))

    assert repo.authenticate(login, "senha_errada") is None


def test_authenticate_missing_user():
    repo = UserRepo()

    assert repo.authenticate(new_login(), "senha_secreta") is None


def test_update_password(db_cleanup):
    repo = UserRepo()
    login = new_login()

    user_id = repo.create_user(User(login=login, password="senha_antiga"))
    db_cleanup.users.append(user_id)

    repo.update_password(user_id, "senha_nova")

    assert repo.authenticate(login, "senha_antiga") is None
    assert repo.authenticate(login, "senha_nova") is not None


def test_update_password_missing_user():
    repo = UserRepo()

    with pytest.raises(ValueError, match="User not found"):
        repo.update_password(-1, "senha_nova")


@pytest.mark.parametrize("login",["curto", "Maiusculas123", "com espaco1", "a" * 21])
def test_invalid_login(login):
    with pytest.raises(ValidationError):
        User(login=login, password="senha_secreta")
