from typing import NamedTuple


class Image(NamedTuple):
    """An image the student attached to a question. Sent to Gemini, never stored."""

    data: bytes
    mime_type: str
