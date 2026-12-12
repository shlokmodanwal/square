"""Import all ORM models so SQLAlchemy Base.metadata knows every table."""

from app.modules.admin.models import AuditLog, Discount, DiscountUsage
from app.modules.auth.models import RefreshToken
from app.modules.bulk_orders.models import (
    BulkOrderQuote,
    BulkOrderRequest,
    BulkOrderStatusHistory,
)
from app.modules.cart.models import Cart, CartItem
from app.modules.categories.models import Category
from app.modules.collections.models import Collection, ProductCollection
from app.modules.college_edition.models import College, CollegeEditionDrop
from app.modules.custom_designs.models import (
    CustomDesign,
    CustomDesignApproval,
    CustomDesignAsset,
    CustomDesignTemplate,
)
from app.modules.inventory.models import (
    InventoryLevel,
    InventoryMovement,
    InventoryReservation,
)
from app.modules.notifications.models import Notification
from app.modules.orders.models import Order, OrderItem, OrderStatusHistory
from app.modules.payments.models import Payment, PaymentWebhookEvent, Refund
from app.modules.products.models import Product, ProductImage, ProductVariant
from app.modules.reviews.models import Review
from app.modules.users.models import User, UserAddress

__all__ = [
    "AuditLog",
    "BulkOrderQuote",
    "BulkOrderRequest",
    "BulkOrderStatusHistory",
    "Cart",
    "CartItem",
    "Category",
    "Collection",
    "College",
    "CollegeEditionDrop",
    "CustomDesign",
    "CustomDesignApproval",
    "CustomDesignAsset",
    "CustomDesignTemplate",
    "Discount",
    "DiscountUsage",
    "InventoryLevel",
    "InventoryMovement",
    "InventoryReservation",
    "Notification",
    "Order",
    "OrderItem",
    "OrderStatusHistory",
    "Payment",
    "PaymentWebhookEvent",
    "Product",
    "ProductCollection",
    "ProductImage",
    "ProductVariant",
    "RefreshToken",
    "Refund",
    "Review",
    "User",
    "UserAddress",
]
