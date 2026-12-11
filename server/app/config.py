from typing import Literal

from pydantic import Field, PostgresDsn, RedisDsn, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")

    redis_url: RedisDsn
    postgres_url: PostgresDsn
    jwt_secret: SecretStr = Field(min_length=32)
    frontend_url: str = "http://localhost:5173"
    cors_extra_origins: list[str] = []
    payments_mode: Literal["mock", "live"] = "mock"
    smtp_host: str = "localhost"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_from: str = "no-reply@localhost"
    dev_email_code: str | None = Field(default=None, pattern=r"^[0-9]{6}$")
    metered_url: str = ""
    metered_secret_key: str = ""
    metered_expiry_hours: int = 48
    cf_turn_key_id: str = ""
    cf_turn_api_token: SecretStr = SecretStr("")
    cf_turn_ttl_seconds: int = Field(default=86400, ge=300, le=172800)
    bucket_api: str = ""
    bucket_access_key_id: str = ""
    bucket_secret_access_key: SecretStr = SecretStr("")
    signaling_url: str = "ws://localhost:8000/ws/signaling"
    stun_urls: list[str] = ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"]
    turn_servers: list[dict[str, str | list[str]]] = []
    current_key: str = "turn:current"
    previous_key: str = "turn:previous"
    admin_user_password: SecretStr | None = Field(default=None, min_length=32)

    @property
    def allowed_origins(self) -> list[str]:
        origins = [self.frontend_url, *self.cors_extra_origins]
        seen: list[str] = []
        for origin in origins:
            clean = origin.strip().rstrip("/")
            if clean and clean not in seen:
                seen.append(clean)
        return seen

settings = Settings()
