import uuid

from fastapi import HTTPException


def guest_user_id(session_id: str | None) -> str:
    if session_id is None:
        return f"guest_{uuid.uuid4()}"
    try:
        return f"guest_{uuid.UUID(session_id)}"
    except ValueError as exc:
        raise HTTPException(status_code=400, detail="X-Guest-Session must be a UUID.") from exc
