from src.core.loginLimiter import LoginLimiter


class FakeClock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


def make_limiter(max_failures=3, window_seconds=60):
    clock = FakeClock()
    return LoginLimiter(max_failures, window_seconds, clock=clock), clock


def test_allows_until_the_limit():
    limiter, _ = make_limiter()
    for _ in range(2):
        limiter.record_failure("aluno")

    assert limiter.retry_after("aluno") == 0


def test_blocks_at_the_limit_until_the_oldest_failure_expires():
    limiter, clock = make_limiter()
    limiter.record_failure("aluno")
    clock.now += 10
    limiter.record_failure("aluno")
    limiter.record_failure("aluno")

    assert limiter.retry_after("aluno") == 50

    clock.now += 49.5
    assert limiter.retry_after("aluno") == 1

    clock.now += 0.5
    assert limiter.retry_after("aluno") == 0


def test_reset_clears_the_failures():
    limiter, _ = make_limiter()
    for _ in range(3):
        limiter.record_failure("aluno")

    limiter.reset("aluno")

    assert limiter.retry_after("aluno") == 0


def test_old_failures_do_not_count():
    limiter, clock = make_limiter()
    limiter.record_failure("aluno")
    limiter.record_failure("aluno")
    clock.now += 61
    limiter.record_failure("aluno")

    assert limiter.retry_after("aluno") == 0
