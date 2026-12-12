from app.core.logging import get_logger
from app.services.email import EmailService
from app.workers.celery_app import celery_app

logger = get_logger(__name__)


@celery_app.task(
    name="app.workers.tasks.notifications.send_transactional_email",
    autoretry_for=(Exception,),
    retry_backoff=True,
    max_retries=3,
)
def send_transactional_email(to_email: str, subject: str, body_text: str) -> None:
    """Deliver transactional email asynchronously via Celery."""
    EmailService.send_email(
        to_email=to_email,
        subject=subject,
        body_text=body_text,
    )
    logger.info("celery_email_sent", to_email=to_email, subject=subject)
