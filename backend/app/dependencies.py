
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.database import get_db
from app.db_models import User
from app.services.auth import decode_access_token


security = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(security)
    ],
    db: Session = Depends(get_db)
) -> User:

    auth_error = HTTPException(
        status_code=401,
        detail="Invalid or expired authentication token.",
        headers={"WWW-Authenticate": "Bearer"}
    )

    if credentials is None:
        raise auth_error

    try:
        user_id = decode_access_token(credentials.credentials)
    except ValueError:
        raise auth_error

    user = db.get(User, user_id)

    if user is None:
        raise auth_error

    return user
