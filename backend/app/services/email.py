import smtplib
from email.message import EmailMessage

from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class EmailService:
    """Transactional email adapter (SMTP)."""

    @staticmethod
    def send_email(*, to_email: str, subject: str, body_text: str) -> None:
        settings = get_settings()
        msg = EmailMessage()
        msg["Subject"] = subject
        msg["From"] = f"{settings.EMAIL_FROM_NAME} <{settings.EMAIL_FROM_ADDRESS}>"
        msg["To"] = to_email
        msg.set_content(body_text)

        if settings.APP_ENV in ("development", "test") and settings.SMTP_HOST == "localhost":
            logger.info(
                "email_dispatched_dev",
                to_email=to_email,
                subject=subject,
            )
            return

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USERNAME and settings.SMTP_PASSWORD:
                server.starttls()
                server.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            server.send_message(msg)
