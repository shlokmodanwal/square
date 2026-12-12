import asyncio
from datetime import UTC, datetime

from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.logging import get_logger
from app.modules.inventory.models import InventoryLevel, InventoryReservation
from app.modules.orders.models import Order
from app.workers.celery_app import celery_app

logger = get_logger(__name__)


async def _expire_reservations_async() -> int:
    now = datetime.now(UTC)
    expired_count = 0

    async with AsyncSessionLocal() as session, session.begin():
        stmt = (
            select(InventoryReservation)
            .where(
                InventoryReservation.status == "active",
                InventoryReservation.expires_at < now,
            )
            .order_by(InventoryReservation.variant_id.asc())
            .with_for_update(skip_locked=True)
        )
        reservations = list((await session.execute(stmt)).scalars().all())
        if not reservations:
            return 0

        variant_ids = sorted({r.variant_id for r in reservations})
        levels_stmt = (
            select(InventoryLevel)
            .where(InventoryLevel.variant_id.in_(variant_ids))
            .order_by(InventoryLevel.variant_id.asc())
            .with_for_update()
        )
        levels = {
            lvl.variant_id: lvl
            for lvl in (await session.execute(levels_stmt)).scalars().all()
        }

        affected_order_ids = set()
        for res in reservations:
            level = levels.get(res.variant_id)
            if level is not None:
                level.quantity_reserved = max(
                    0, level.quantity_reserved - res.quantity
                )
            res.status = "expired"
            affected_order_ids.add(res.order_id)
            expired_count += 1

        if affected_order_ids:
            orders_stmt = select(Order).where(
                Order.id.in_(affected_order_ids),
                Order.order_status == "pending_payment",
            )
            for order in (await session.execute(orders_stmt)).scalars().all():
                order.order_status = "cancelled"

    return expired_count


@celery_app.task(name="app.workers.tasks.inventory.release_expired_reservations")
def release_expired_reservations() -> int:
    """Periodic task releasing expired 15-minute checkout stock holds."""
    count = asyncio.run(_expire_reservations_async())
    if count:
        logger.info("released_expired_inventory_reservations", count=count)
    return count
