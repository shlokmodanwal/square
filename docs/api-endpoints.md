# SQUARE — REST API v1 Specification

**Base URL:** `/api/v1`  
**Content Type:** `application/json`  
**Authentication:** Bearer JWT (`Authorization: Bearer <access_token>`) + `HttpOnly` Secure refresh cookie (`square_refresh_token`).

---

## 1. Conventions: Envelopes, Pagination, Rate Limits & RBAC

### Standard Success Envelope
```json
{
  "success": true,
  "data": {},
  "meta": {
    "request_id": "req_01J...",
    "pagination": {
      "page": 1,
      "page_size": 20,
      "total_items": 84,
      "total_pages": 5
    }
  }
}
```

### Standard Error Envelope
```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Only 2 units left for Obsidian Black / L.",
    "details": [{ "field": "items[0].quantity", "issue": "exceeds_available" }]
  },
  "meta": { "request_id": "req_01J..." }
}
```

### Role Matrix
- **Public (`*`):** Unauthenticated visitor (or guest token via `X-Guest-Token`).
- **Customer (`customer`):** Authenticated shopper.
- **Reviewer (`designer_reviewer`):** Print/design QA staff.
- **Admin (`admin` / `super_admin`):** Full store, inventory, discount, analytics, and user operations.

---

## 2. System & Health Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Liveness check (process up) |
| `GET` | `/ready` | Public | Readiness check (PostgreSQL + Redis connectivity) |

---

## 3. Module Endpoints

### 3.1 Authentication (`/auth`)
| Method | Endpoint | Auth | Rate Limit | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | 5/min/IP | Register account, hash password (Argon2id), send verification email |
| `POST` | `/auth/login` | Public | 10/min/IP | Authenticate credentials, issue JWT access + HttpOnly refresh cookie |
| `POST` | `/auth/refresh` | Cookie | 20/min/IP | Rotate refresh token family; revoke family on reuse detection |
| `POST` | `/auth/logout` | Customer+ | — | Revoke current refresh token & clear cookie |
| `POST` | `/auth/verify-email` | Public | 10/min/IP | Verify email via signed single-use token |
| `POST` | `/auth/forgot-password` | Public | 3/min/IP | Dispatch password reset email (constant-time response) |
| `POST` | `/auth/reset-password` | Public | 5/min/IP | Reset password with valid token & revoke active refresh tokens |
| `GET` | `/auth/me` | Customer+ | — | Return current authenticated user claims & profile |

---

### 3.2 Users (`/users`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/users/me` | Customer+ | Get current user profile |
| `PATCH` | `/users/me` | Customer+ | Update name or phone |
| `PATCH` | `/users/me/password` | Customer+ | Change password (verifies current password) |
| `GET` | `/users/me/addresses` | Customer+ | List saved shipping addresses |
| `POST` | `/users/me/addresses` | Customer+ | Create shipping address (handles `is_default` atomically) |
| `PATCH` | `/users/me/addresses/{address_id}` | Customer+ | Update owned address |
| `DELETE` | `/users/me/addresses/{address_id}` | Customer+ | Delete owned address |

---

### 3.3 Products (`/products`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/products` | Public | Paginated catalogue (`q`, `category`, `collection`, `college_drop`, `size`, `color`, `fit`, `min_price`, `max_price`, `customizable_only`, `sort`) |
| `GET` | `/products/{slug}` | Public | Full product detail with variants, available stock counts, images, and print template (if customizable) |
| `GET` | `/products/{slug}/related` | Public | Related products by category/collection |
| `POST` | `/products` | Admin | Create product + initial variants |
| `PATCH` | `/products/{product_id}` | Admin | Update product metadata or status |
| `DELETE` | `/products/{product_id}` | Admin | Soft-archive product (`status = 'archived'`) |
| `POST` | `/products/{product_id}/variants` | Admin | Add variant + initialize `inventory_levels` row |
| `PATCH` | `/products/{product_id}/variants/{variant_id}` | Admin | Update variant pricing/active flag |
| `POST` | `/products/{product_id}/images` | Admin | Attach uploaded Cloudinary image metadata |
| `DELETE` | `/products/{product_id}/images/{image_id}` | Admin | Remove image |

---

### 3.4 Categories (`/categories`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/categories` | Public | Hierarchical tree of active categories (Redis cached) |
| `GET` | `/categories/{slug}` | Public | Category detail + breadcrumbs |
| `POST` | `/categories` | Admin | Create category |
| `PATCH` | `/categories/{category_id}` | Admin | Update category & invalidate cache |
| `DELETE` | `/categories/{category_id}` | Admin | Deactivate/delete empty category |

---

### 3.5 Collections (`/collections`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/collections` | Public | List active & limited-drop collections |
| `GET` | `/collections/{slug}` | Public | Collection showcase + paginated products |
| `POST` | `/collections` | Admin | Create collection |
| `PATCH` | `/collections/{collection_id}` | Admin | Update collection & drop window |
| `PUT` | `/collections/{collection_id}/products` | Admin | Sync curated product list & sort order |

---

### 3.6 College Edition (`/college-edition`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/college-edition/colleges` | Public | List verified colleges (`q`, `city`, `state`) |
| `GET` | `/college-edition/colleges/{slug}` | Public | College profile & its active/past merchandise drops |
| `GET` | `/college-edition/drops` | Public | Active campus capsule drops |
| `GET` | `/college-edition/drops/{slug}` | Public | Drop detail + exclusive campus merchandise |
| `POST` | `/college-edition/colleges` | Admin | Register new college partner |
| `POST` | `/college-edition/drops` | Admin | Launch a college edition drop |
| `PATCH` | `/college-edition/drops/{drop_id}` | Admin | Update drop dates/status |

---

### 3.7 Inventory (`/inventory`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/inventory` | Admin | Paginated inventory across SKUs (`low_stock_only`, `q`) |
| `GET` | `/inventory/{variant_id}/movements` | Admin | Audit ledger of stock movements for a SKU |
| `POST` | `/inventory/{variant_id}/adjust` | Admin | Atomic stock restock or manual adjustment + movement record |
| `PATCH` | `/inventory/{variant_id}/threshold` | Admin | Update low-stock alert threshold |

---

### 3.8 Cart (`/cart`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/cart` | Public/Guest/Customer | Fetch active cart with live variant stock & authoritative price totals |
| `POST` | `/cart/items` | Public/Guest/Customer | Add ready-made variant or custom design item to cart |
| `PATCH` | `/cart/items/{item_id}` | Public/Guest/Customer | Update item quantity (validated against stock) |
| `DELETE` | `/cart/items/{item_id}` | Public/Guest/Customer | Remove cart item |
| `POST` | `/cart/merge` | Customer | Merge guest cart (`X-Guest-Token`) into authenticated user cart on login |
| `POST` | `/cart/apply-discount` | Public/Guest/Customer | Preview promo code validity & discount amount against current cart |

---

### 3.9 Orders (`/orders`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/orders/checkout` | Customer (or Guest w/ email) | Validate cart, apply discount, reserve inventory atomically, create Order + Razorpay order (`Idempotency-Key` header required) |
| `GET` | `/orders` | Customer | List authenticated customer's orders (paginated) |
| `GET` | `/orders/{order_number}` | Customer | Get full order detail, items, custom print status & timeline |
| `POST` | `/orders/track` | Public | Track order by `order_number` + `email`/`phone` (rate-limited) |
| `POST` | `/orders/{order_number}/cancel` | Customer | Cancel eligible order (`pending_payment` / early `confirmed`) & release stock |

---

### 3.10 Payments (`/payments`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/payments/razorpay/verify` | Customer/Guest | Verify `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` via HMAC-SHA256; commit order & stock atomically |
| `POST` | `/payments/razorpay/webhook` | Razorpay Signature | Verify `X-Razorpay-Signature` on raw body; deduplicate `event_id`; handle `payment.captured`, `payment.failed`, `refund.processed` |
| `GET` | `/payments/{order_number}` | Customer | Retrieve payment status & receipt reference |
| `POST` | `/payments/{payment_id}/refund` | Admin | Initiate full/partial Razorpay refund & log `refunds` row |

---

### 3.11 Reviews (`/reviews`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/products/{slug}/reviews` | Public | Paginated approved reviews + rating distribution breakdown |
| `POST` | `/products/{slug}/reviews` | Customer | Submit review (marks `is_verified_purchase` if user bought & received product) |
| `PATCH` | `/reviews/{review_id}` | Customer | Edit own review |
| `DELETE` | `/reviews/{review_id}` | Customer / Admin | Delete own review or moderate |

---

### 3.12 Custom Designs & Printing (`/custom-designs`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/custom-designs/blanks` | Public | List customizable blank garments with print zones & pricing rules |
| `POST` | `/custom-designs/upload-signature` | Public/Customer | Generate signed Cloudinary upload params (enforces MIME & max size) |
| `POST` | `/custom-designs/quote` | Public/Customer | Calculate authoritative custom print price from blank + print method + layers + qty |
| `GET` | `/custom-designs` | Customer | List user's saved custom designs |
| `POST` | `/custom-designs` | Public/Customer | Save custom design spec + uploaded asset metadata |
| `GET` | `/custom-designs/{design_id}` | Owner/Admin | Fetch design spec, preview URLs & approval feedback |
| `PATCH` | `/custom-designs/{design_id}` | Owner | Edit draft or `changes_requested` design |
| `POST` | `/custom-designs/{design_id}/submit` | Owner | Submit design for printability approval (`pending_review`) |

---

### 3.13 Bulk Orders (`/bulk-orders`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/bulk-orders/estimate` | Public | Instant tiered volume discount estimator by blank & total quantity |
| `POST` | `/bulk-orders` | Public/Customer | Submit bulk / college event order request (MOQ >= 15) |
| `GET` | `/bulk-orders` | Customer | List authenticated customer's bulk requests |
| `GET` | `/bulk-orders/{request_number}` | Owner/Admin | View bulk request, quotes & production timeline |
| `POST` | `/bulk-orders/{request_number}/quotes/{quote_id}/accept` | Owner | Accept official quote & generate payment/order milestone |

---

### 3.14 Notifications (`/notifications`)
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/notifications` | Customer+ | Paginated in-app notifications (`unread_only`) |
| `PATCH` | `/notifications/{notification_id}/read` | Customer+ | Mark single notification read |
| `POST` | `/notifications/read-all` | Customer+ | Mark all notifications read |

---

### 3.15 Admin Dashboard Operations (`/admin`)
All `/admin/*` endpoints require `admin` or `super_admin` (except design review endpoints which also permit `designer_reviewer`).

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/analytics/overview` | Admin | Revenue, AOV, orders by channel (ready-made vs custom vs bulk), top SKUs, low-stock count |
| `GET` | `/admin/analytics/sales-series` | Admin | Time-series revenue & order volume (`daily`, `weekly`, `monthly`) |
| `GET` | `/admin/orders` | Admin | Filterable order queue (`status`, `payment_status`, `has_custom_items`, `q`) |
| `PATCH` | `/admin/orders/{order_number}/status` | Admin | Advance order / print production status + tracking AWB + trigger notification |
| `GET` | `/admin/custom-designs/queue` | Reviewer+ | List designs awaiting review (`pending_review`, `changes_requested`) |
| `POST` | `/admin/custom-designs/{design_id}/review` | Reviewer+ | Approve, request changes, or reject design with feedback |
| `GET` | `/admin/bulk-orders` | Admin | List all bulk inquiries filtered by status |
| `POST` | `/admin/bulk-orders/{request_number}/quotes` | Admin | Issue versioned bulk quote (`unit_price_paise`, `setup_fee_paise`, `valid_until`) |
| `PATCH` | `/admin/bulk-orders/{request_number}/status` | Admin | Update bulk production stage (`in_production`, `quality_check`, `dispatched`, `completed`) |
| `GET` | `/admin/customers` | Admin | Search customers with LTV & order count summary |
| `PATCH` | `/admin/customers/{user_id}/status` | SuperAdmin/Admin | Activate/suspend customer or update role (SuperAdmin only for role changes) |
| `GET` | `/admin/discounts` | Admin | List promo codes & usage counts |
| `POST` | `/admin/discounts` | Admin | Create promo code |
| `PATCH` | `/admin/discounts/{discount_id}` | Admin | Update/deactivate promo code |
