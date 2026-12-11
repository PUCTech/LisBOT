"""Limits wrong-password attempts per login, against password guessing.

Counted per login, not per IP: the login request comes from the Next.js server,
not from the student's browser, so on Vercel every student would share one IP.

Kept in memory: enough for a single API process (as on Render). With several
processes or machines each one counts on its own, so the real limit is
LOGIN_MAX_FAILURES times the number of processes.
"""
import math
import threading
import time
from collections import deque

from src.core.config import LOGIN_MAX_FAILURES, LOGIN_WINDOW_SECONDS

# Past this many tracked logins, entries with no recent failure are dropped.
_PRUNE_ABOVE = 10_000


class LoginLimiter:
    def __init__(self, max_failures: int, window_seconds: float, clock=time.monotonic):
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self._clock = clock
        self._failures: dict[str, deque[float]] = {}
        self._lock = threading.Lock()

    @staticmethod
    def _key(login: str) -> str:
        return login.strip().lower()

    def _recent(self, key: str, now: float) -> deque[float]:
        failures = self._failures.get(key, deque())
        while failures and now - failures[0] >= self.window_seconds:
            failures.popleft()
        if not failures:
            self._failures.pop(key, None)
        return failures

    def retry_after(self, login: str) -> int:
        """Seconds until this login may try again; 0 if it may try now."""
        with self._lock:
            now = self._clock()
            failures = self._recent(self._key(login), now)
            if len(failures) < self.max_failures:
                return 0
            # Blocked until the oldest failure in the window expires.
            return max(1, math.ceil(failures[0] + self.window_seconds - now))

    def record_failure(self, login: str) -> None:
        with self._lock:
            now = self._clock()
            key = self._key(login)
            failures = self._recent(key, now)
            failures.append(now)
            self._failures[key] = failures
            if len(self._failures) > _PRUNE_ABOVE:
                for other in list(self._failures):
                    self._recent(other, now)

    def reset(self, login: str) -> None:
        with self._lock:
            self._failures.pop(self._key(login), None)

    def clear(self) -> None:
        with self._lock:
            self._failures.clear()


login_limiter = LoginLimiter(LOGIN_MAX_FAILURES, LOGIN_WINDOW_SECONDS)
