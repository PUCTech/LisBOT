from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from sqlalchemy.exc import IntegrityError

from src.repo.database import SessionLocal
from src.domain.UserDomain import User
from src.models.UserModel import UserModel


password_hasher = PasswordHasher()

# Verified against when the login doesn't exist, so a missing user takes as long
# to reject as a wrong password and response times don't reveal which logins exist.
_DUMMY_HASH = password_hasher.hash("dummy-password")


class UserRepo:

    def create_user(self, user: User) -> int:
        """Saves a new user, hashing the plain-text password. Returns the new user's id."""
        try:
            with SessionLocal.begin() as db:
                user_model = UserModel(
                    login=user.login,
                    password=password_hasher.hash(user.password)
                )

                db.add(user_model)
                db.flush()
                return user_model.id
        except IntegrityError as error:
            # login is UNIQUE in the users table.
            raise ValueError("Login already in use.") from error

    def get_user(self, user_id: int) -> User | None:
        with SessionLocal() as db:
            user_model = db.get(UserModel, user_id)
            return self._to_domain(user_model)

    def get_user_by_login(self, login: str) -> User | None:
        with SessionLocal() as db:
            user_model = (
                db.query(UserModel)
                .filter(UserModel.login == login)
                .first()
            )
            return self._to_domain(user_model)

    def authenticate(self, login: str, password: str) -> User | None:
        """Returns the user if login and password match, otherwise None."""
        with SessionLocal.begin() as db:
            user_model = (
                db.query(UserModel)
                .filter(UserModel.login == login)
                .first()
            )

            if user_model is None:
                try:
                    password_hasher.verify(_DUMMY_HASH, password)
                except VerificationError:
                    pass
                return None

            try:
                password_hasher.verify(user_model.password, password)
            except (VerificationError, InvalidHashError):
                # InvalidHashError: the stored value isn't an Argon2 hash.
                return None

            # Upgrade the stored hash if the hasher's parameters changed since it was made.
            if password_hasher.check_needs_rehash(user_model.password):
                user_model.password = password_hasher.hash(password)

            return self._to_domain(user_model)

    def update_password(self, user_id: int, new_password: str):
        with SessionLocal.begin() as db:
            user_model = db.get(UserModel, user_id)

            if user_model is None:
                raise ValueError("User not found.")

            user_model.password = password_hasher.hash(new_password)

    @staticmethod
    def _to_domain(user_model: UserModel | None) -> User | None:
        if user_model is None:
            return None

        # password holds the stored hash, never the plain-text password.
        return User(
            user_id=user_model.id,
            login=user_model.login,
            password=user_model.password
        )
