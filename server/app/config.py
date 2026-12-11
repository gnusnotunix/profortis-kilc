from typing import Literal

from pydantic import Field, PostgresDsn, RedisDsn, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")

    redis_url: RedisDsn
    postgres_url: PostgresDsn
    jwt_secret: SecretStr = Field(min_length=32)
    frontend_url: str = "http://localhost:5173"
    payments_mode: Literal["mock", "live"] = "mock"
    smtp_host: str = "localhost"
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: SecretStr = SecretStr("")
    smtp_from: str = "no-reply@localhost"
    dev_email_code: str | None = Field(default=None, pattern=r"^[0-9]{6}$")
    metered_url: str
    metered_secret_key: str
    metered_expiry_hours: int
    bucket_api: str
    bucket_access_key_id: str
    bucket_secret_access_key: SecretStr
    signaling_url: str
    stun_urls: list[str]
    turn_servers: list[dict[str, str | list[str]]]
    current_key: str
    previous_key: str
    admin_user_password: SecretStr | None = Field(default=None, min_length=32)

settings = Settings()
