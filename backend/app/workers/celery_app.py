from celery import Celery
from celery.schedules import crontab

from app.core.config import get_settings

settings = get_settings()

celery_app = Celery(
    "square_workers",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=[
        "app.workers.tasks.notifications",
        "app.workers.tasks.inventory",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "release-expired-inventory-reservations": {
            "task": "app.workers.tasks.inventory.release_expired_reservations",
            "schedule": crontab(minute="*/2"),
        }
    },
)


@celery_app.task(name="app.workers.celery_app.ping")
def ping() -> str:
    """Smoke-test Celery worker connectivity."""
    return "pong"
