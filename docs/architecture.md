# SQUARE — System Architecture & Engineering Blueprint

## 1. Requirements Analysis

**SQUARE** is a dual-channel streetwear and college merchandise e-commerce platform serving two distinct commercial workflows within one unified brand experience:

1. **Channel 1 — Ready-Made Merchandise:**
   - Curated streetwear (oversized tees, boxy fits, heavy GSM drops), seasonal **Limited Collections**, and campus-specific **College Edition** capsules.
   - Multi-variant catalogue (size × colour), real-time stock visibility, guest-to-user persistent cart, discount codes, Razorpay checkout, and shipment tracking.
2. **Channel 2 — Custom T-Shirt Printing & Bulk Orders:**
   - Interactive studio where customers pick an eligible blank garment, select size/colour, upload high-res artwork directly to Cloudinary, add custom typography layers, preview front/back placement, and receive real-time authoritative pricing.
   - **Pre-production Design Approval:** Custom prints enter a reviewer QA queue (`pending_review` → `approved` / `changes_requested`) to verify printability (DPI, bleed, contrast) before entering the print queue.
   - **Bulk / Campus Event Orders:** Inquiries for ≥15 units with size distribution breakdowns, admin-issued versioned quotes, quote acceptance, and multi-stage production tracking.
3. **Admin Operations Suite:**
   - Unified dashboard for product/variant CRUD, SKU inventory & audit movements, order & print-queue progression, design approval, bulk quoting, customer management, discount campaigns, and channel-segmented sales analytics.

### Non-Functional Requirements
- **Financial & Inventory Integrity:** Zero overselling under concurrent checkouts; zero duplicate orders or double-processed payments; integer-paise math across backend and database.
- **Security:** Argon2id password hashing, short-lived JWT access tokens + rotating `HttpOnly` refresh cookies, strict RBAC (`customer`, `designer_reviewer`, `admin`, `super_admin`), Razorpay HMAC-SHA256 signature & raw-body webhook verification, Redis rate limiting, and signed Cloudinary direct uploads.
- **Performance & Scalability:** Next.js App Router SSR/ISR for editorial storefront pages, Redis caching for hot catalogue/category trees, Celery background workers for email/notifications/image inspection/reservation expiry, and indexed PostgreSQL queries.

---

## 2. High-Level System Architecture

```mermaid
flowchart LR
    User["Shopper / College Club / Admin"] -->|HTTPS| Vercel["Frontend: Next.js App Router (Vercel)"]
    Vercel -->|REST JSON + Cookies| API["Backend API: FastAPI (Render / AWS)"]
    User -->|Direct Signed Upload| Cloudinary["Cloudinary CDN & Media"]
    User -->|Checkout Modal| Razorpay["Razorpay Gateway"]
    Razorpay -->|Signed Webhooks| API
    API -->|SQLAlchemy 2.0 Async| Postgres[("PostgreSQL 16")]
    API -->|Cache / Rate Limit / Locks| Redis[("Redis 7")]
    API -->|Enqueue Tasks| Redis
    Redis -->|Broker| Celery["Celery Workers & Beat"]
    Celery --> Postgres
    Celery --> Cloudinary
    Celery -->|Transactional Email / SMS| Notifier["Notification Provider"]
```

---

## 3. Frontend Architecture (`/frontend`)

- **Next.js App Router Split:**
  - **Server Components (default):** Editorial home, `/shop`, `/collections/[slug]`, `/college-edition`, and `/products/[slug]` fetch initial catalogue payloads for fast SEO-friendly first paint and crisp metadata.
  - **Client Islands:** Interactive variant pickers, CartDrawer, Customizer Canvas, Checkout modal, and Admin tables isolate `"use client"` boundaries so bundle sizes remain small.
- **State Separation Rule:**
  - **TanStack Query:** Owns all server state (products, cart totals, orders, admin queues, analytics) with deterministic cache keys and optimistic updates where safe.
  - **Zustand:** Owns strictly ephemeral/client UI state (`CartDrawer` open state, `guestToken`, `Customizer` active layer/side/tool state, auth session hydration).
- **SQUARE Design Tokens:**
  - Background `#F8F7F4` (Warm Bone), Primary `#171717` (Obsidian), Secondary `#343434` (Charcoal), Card `#E9E7E2` (Stone), Accent `#C6F135` (Acid Lime).
  - Editorial display typography, generous negative space, crisp 1px borders, mobile-first breakpoints, and Framer Motion micro-interactions (`prefers-reduced-motion` respected).

---

## 4. Backend Modular Architecture (`/backend`)

The backend is structured as a **Modular Monolith** inside FastAPI:

```text
HTTP Request
  └─> Middleware (Correlation ID, Structured Logging, CORS, Rate Limiter)
        └─> Module Router (FastAPI + Pydantic v2 Request Validation)
              └─> Dependencies (Auth JWT + RBAC Guard + Async DB Session)
                    └─> Module Service (Business Rules, Pricing, State Machines)
                          ├─> Module Repository (SQLAlchemy 2.0 + Explicit Locking) ──> PostgreSQL
                          ├─> Redis Cache / Idempotency Store
                          ├─> Infrastructure Adapters (Razorpay, Cloudinary)
                          └─> Celery Task Dispatch (Async Emails, Print Prep, Alerts)
```

### Module Isolation Rules
1. **Layer Separation:** Every module in `app/modules/<domain>/` strictly separates `models.py` (SQLAlchemy), `schemas.py` (Pydantic), `repository.py` (SQL), `service.py` (domain logic), and `router.py` (HTTP transport).
2. **No Cross-Module Table Writes:** Module A never mutates Module B's tables directly; it calls Module B's service interface (e.g., `OrdersService` calls `InventoryService.reserve_items()` inside the caller's DB transaction).
3. **Authoritative Pricing:** The frontend never sends authoritative prices. `CartService`, `OrdersService`, and `CustomDesignsService` recompute every paise total server-side from database records.

---

## 5. Security & Scalability Design

| Concern | Implementation Strategy |
| :--- | :--- |
| **Authentication** | Access JWT (15 min, HS256/RS256) + opaque Refresh Token (14 days, SHA-256 hashed in DB, `HttpOnly; SameSite=Lax; Secure` cookie). Refresh token rotation detects token theft by revoking the entire `family_id`. |
| **Passwords** | `argon2-cffi` (Argon2id) with tuned memory/time cost. |
| **RBAC** | Dependency guards `require_roles(Role.ADMIN, ...)` checked on every protected endpoint; resource ownership verified at query/service level for customer resources. |
| **Rate Limiting** | Redis sliding-window middleware keyed by IP (public/auth endpoints) and `user_id` (authenticated endpoints). Strict limits on `/auth/*`, `/orders/track`, and `/custom-designs/upload-signature`. |
| **Razorpay Security** | Client verification checks HMAC-SHA256 of `order_id|payment_id` with `RAZORPAY_KEY_SECRET`. Webhook handler verifies `X-Razorpay-Signature` over raw request bytes with `RAZORPAY_WEBHOOK_SECRET` using constant-time comparison (`hmac.compare_digest`), and logs `razorpay_event_id` to guarantee idempotency. |
| **Media Uploads** | Backend issues short-lived signed Cloudinary upload signatures restricted by folder, MIME type (`png`, `svg`, `webp`, `jpeg`), and max file size; browsers upload directly to Cloudinary without buffering large print files through FastAPI. |
| **Redis Caching** | Caches category tree, active collections, college directory, and hot product detail payloads (`TTL 60–300s`), invalidated explicitly on admin mutations. |
| **Background Jobs** | Celery workers process transactional emails, notification fan-out, Cloudinary print-asset metadata/DPI validation, and periodic 2-minute sweeps for expired 15-minute checkout inventory reservations. |
| **Observability** | `structlog` JSON logs carrying `request_id`, `user_id`, `order_number`, latency, and status code; `/health` and `/ready` endpoints for orchestrator probes. |

---

## 6. Phased Implementation Roadmap

1. **Phase 1 — Project Setup & Database Integration:** Monorepo scaffolding, Docker Compose (Postgres + Redis), FastAPI core, SQLAlchemy 2.0 async engine, Alembic initial migration, Next.js + Tailwind + shadcn/ui setup.
2. **Phase 2 — Frontend Design & Reusable UI Components:** SQUARE design system tokens, typography, editorial layout shell, Header/Footer/CartDrawer, Framer Motion primitives, reusable product & form components.
3. **Phase 3 — Backend Modules & API Development:** Core repositories/services, health probes, categories, collections, college edition, products, inventory, reviews, structured logging, error handling.
4. **Phase 4 — Product Catalogue & Shopping Cart:** Storefront `/shop`, `/collections`, `/college-edition`, `/products/[slug]`, guest/authenticated persistent cart, guest-to-user cart merge, Redis catalogue caching.
5. **Phase 5 — Authentication & Customer Accounts:** Registration, login, JWT + HttpOnly refresh rotation, password reset, customer profile, saved addresses, order history.
6. **Phase 6 — Checkout & Razorpay Integration:** Atomic stock reservation, discount engine, Razorpay order creation, signature verification, idempotent webhook handler, order tracking, Celery notifications.
7. **Phase 7 — Custom T-Shirt Printing Workflow:** Blank templates, Cloudinary signed uploads, interactive T-shirt studio (artwork + text + placement), live pricing engine, design submission & reviewer approval workflow, bulk order inquiry & quoting.
8. **Phase 8 — Admin Dashboard & Inventory Management:** Admin route protection, product/variant/inventory CRUD, order & print-queue status management, design approval queue, bulk quote management, discount CRUD, sales analytics.
9. **Phase 9 — Testing, Optimisation & Deployment:** Full unit/integration/e2e test suites, query & N+1 optimization, Lighthouse/Core Web Vitals tuning, production Docker/Render/Vercel deployment checklists.
