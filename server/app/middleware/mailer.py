import logging
import secrets
import smtplib
import ssl
from email.message import EmailMessage

from ..config import settings

logger = logging.getLogger(__name__)


def is_dev_mail_mode() -> bool:
    return (
        settings.payments_mode == "mock"
        and settings.smtp_host in ("localhost", "127.0.0.1")
        and not settings.smtp_user
    )


def generate_email_code() -> str:
    if settings.dev_email_code:
        return settings.dev_email_code
    if is_dev_mail_mode():
        return "123456"
    return f"{secrets.randbelow(1_000_000):06d}"


def send_verification_code(email: str, code: str) -> None:
    _send(email, "Код подтверждения", f"Ваш код подтверждения: {code}")


def send_password_reset(email: str, code: str) -> None:
    _send(email, "Сброс пароля", f"Ваш код для сброса пароля: {code}")


def _send(email: str, subject: str, body: str) -> None:
    if is_dev_mail_mode():
        logger.info("DEV mail [%s] to %s: %s", subject, email, body)
        return

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = settings.smtp_from
    message["To"] = email
    message.set_content(body)

    use_ssl = settings.smtp_port == 465
    context = ssl.create_default_context()
    try:
        server = (smtplib.SMTP_SSL(settings.smtp_host, settings.smtp_port, timeout=10, context=context)
            if use_ssl else smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=10))
        with server as smtp:
            if not use_ssl and settings.smtp_host not in ("localhost", "127.0.0.1"):
                smtp.starttls(context=context)
            if settings.smtp_user:
                smtp.login(settings.smtp_user, settings.smtp_password.get_secret_value())
            smtp.send_message(message)
    except (OSError, smtplib.SMTPException) as error:
        logger.error("Failed to send email: %s", type(error).__name__)
