import os

# Must be set before src.core.config is imported. Doesn't override a value from the
# environment, and load_dotenv doesn't override this one.
os.environ.setdefault("JWT_SECRET", "test-secret-not-for-production-use-0123456789")
