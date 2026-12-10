import uuid
from datetime import UTC, datetime, timedelta
from typing import Literal

import jwt
from fastapi import Request
from fastapi.security import HTTPBearer
from pwdlib import PasswordHash

from .config import settings
from .errors import TokenExpired, Unauthorized

ALGORITHM = "HS256"
ACCESS_TTL = timedelta(minutes=15)
REFRESH_TTL = timedelta(days=30)
REFRESH_COOKIE = "refresh_token"

password_hash = PasswordHash.recommended()
DUMMY_HASH = password_hash.hash("dummy-password")

TokenType = Literal["access", "refresh"]


def create_token(user_id: uuid.UUID, token_type: TokenType, jti: str | None = None) -> str:
    now = datetime.now(UTC)
    ttl = ACCESS_TTL if token_type == "access" else REFRESH_TTL
    payload = {
        "sub": str(user_id),
        "type": token_type,
        "jti": jti or uuid.uuid4().hex,
        "iat": now,
        "exp": now + ttl,
    }
    return jwt.encode(payload, settings.jwt_secret.get_secret_value(), algorithm=ALGORITHM)


def password_changed_key(user_id: uuid.UUID | str) -> str:
    return f"pwd_changed:{user_id}"


class TokenBearer(HTTPBearer):
    def __init__(self, token_type: TokenType):
        super().__init__(auto_error=False)
        self.token_type = token_type

    async def __call__(self, request: Request) -> dict:
        if self.token_type == "access":
            credentials = await super().__call__(request)
            token = credentials.credentials if credentials else None
        else:
            token = request.cookies.get(REFRESH_COOKIE)
        if not token:
            raise Unauthorized()

        try:
            payload = jwt.decode(
                token,
                settings.jwt_secret.get_secret_value(),
                algorithms=[ALGORITHM],
                options={"require": ["sub", "type", "jti", "exp"]},
            )
        except jwt.ExpiredSignatureError:
            raise TokenExpired() if self.token_type == "access" else Unauthorized()
        except jwt.InvalidTokenError:
            raise Unauthorized()

        if payload["type"] != self.token_type:
            raise Unauthorized()
        return payload


access_bearer = TokenBearer("access")
refresh_bearer = TokenBearer("refresh")
