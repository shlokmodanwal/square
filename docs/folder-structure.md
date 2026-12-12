# SQUARE — Monorepo Folder Structure & Directory Reference

This document defines the complete monorepo layout for **SQUARE**, a premium T-shirt printing and college merchandise e-commerce platform, and explains the responsibility of every major directory.

---

## 1. Complete Monorepo Tree

```text
square/
├── .env.example                          # Root Docker Compose & local orchestration env template
├── .gitignore                            # Root git ignore rules (Node, Python, env files, builds)
├── README.md                             # Project overview, quickstart, and phase index
│
├── frontend/                             # Independent Next.js (App Router) TypeScript application
│   ├── .env.example                      # Frontend environment variables template
│   ├── Dockerfile                        # Multi-stage production Dockerfile for Next.js
│   ├── next.config.ts                    # Next.js configuration (Cloudinary domains, headers)
│   ├── package.json                      # Dependencies & scripts
│   ├── tailwind.config.ts                # Tailwind CSS configuration mapped to SQUARE tokens
│   ├── tsconfig.json                     # Strict TypeScript compiler configuration
│   ├── public/
│   │   └── images/                       # Static brand assets, wordmarks, editorial placeholders
│   └── src/
│       ├── app/                          # Next.js App Router pages & layouts
│       │   ├── layout.tsx                # Root layout (fonts, theme, QueryProvider, Toast)
│       │   ├── globals.css               # Global styles & SQUARE CSS variables
│       │   ├── (storefront)/             # Public shopping & customizer routes
│       │   │   ├── page.tsx              # Editorial landing page
│       │   │   ├── shop/                 # Ready-made product catalogue & filters
│       │   │   ├── collections/[slug]/   # Limited & seasonal collection showcases
│       │   │   ├── college-edition/      # Campus-specific merchandise & drops
│       │   │   ├── products/[slug]/      # Product detail page (variants, sizing, reviews)
│       │   │   ├── customize/            # Interactive custom T-shirt studio
│       │   │   ├── bulk-orders/          # Bulk / college club / event inquiry flow
│       │   │   ├── cart/                 # Full-page shopping cart view
│       │   │   ├── checkout/             # Address, discount, Razorpay checkout
│       │   │   └── orders/track/         # Public/authenticated order & print tracking
│       │   ├── (auth)/                   # Authentication routes
│       │   │   ├── login/
│       │   │   ├── register/
│       │   │   └── forgot-password/
│       │   ├── (account)/                # Authenticated customer portal
│       │   │   └── account/
│       │   │       ├── orders/           # Customer order history & invoices
│       │   │       ├── designs/          # Saved custom designs & approval status
│       │   │       └── addresses/        # Saved shipping addresses
│       │   └── (admin)/                  # Role-protected Admin Dashboard
│       │       └── admin/
│       │           ├── products/         # Product & variant CRUD
│       │           ├── inventory/        # Stock levels, reservations & movements
│       │           ├── orders/           # Order fulfillment & production pipeline
│       │           ├── custom-designs/   # Design review & approval queue
│       │           ├── bulk-orders/      # Bulk quote & production management
│       │           ├── customers/        # Customer directory & order summaries
│       │           ├── discounts/        # Promo codes & campaign rules
│       │           └── analytics/        # Revenue, conversion & channel metrics
│       ├── components/
│       │   ├── ui/                       # shadcn/ui base primitives
│       │   ├── layout/                   # Header, Footer, MobileDrawer, CartDrawer
│       │   ├── motion/                   # Reusable Framer Motion reveal/transition wrappers
│       │   ├── storefront/               # ProductCard, VariantSelector, EditorialHero
│       │   ├── customizer/               # T-shirt canvas preview, upload, text controls
│       │   └── admin/                    # Data tables, approval drawers, KPI cards
│       ├── hooks/                        # TanStack Query hooks & custom UI hooks
│       ├── lib/
│       │   └── api/                      # Typed HTTP client, auth refresh, endpoint modules
│       ├── stores/                       # Zustand stores (cart UI, customizer state, session)
│       ├── types/                        # TypeScript domain interfaces & API DTOs
│       └── styles/                       # Design system tokens & typography rules
│
├── backend/                              # Independent Python FastAPI modular backend
│   ├── .env.example                      # Backend & Celery environment variables template
│   ├── Dockerfile                        # Multi-stage Python 3.12 container (API + Celery)
│   ├── pyproject.toml                    # Dependencies, Ruff, Pytest, Mypy configuration
│   ├── alembic.ini                       # Alembic migration configuration
│   ├── alembic/
│   │   ├── env.py                        # Async/sync SQLAlchemy metadata binding
│   │   └── versions/                     # Versioned PostgreSQL schema migrations
│   ├── app/
│   │   ├── main.py                       # FastAPI app factory, lifespan, middleware
│   │   ├── core/                         # Cross-cutting infrastructure primitives
│   │   │   ├── config.py                 # Pydantic Settings (typed env validation)
│   │   │   ├── database.py               # SQLAlchemy 2.0 async engine & session factory
│   │   │   ├── redis.py                  # Redis connection pool & cache helper
│   │   │   ├── security.py               # Argon2id hashing, JWT signing/verification, RBAC
│   │   │   ├── rate_limit.py             # Redis sliding-window rate limiter
│   │   │   ├── logging.py                # Structured JSON logging + correlation IDs
│   │   │   ├── exceptions.py             # Domain exception hierarchy & HTTP handlers
│   │   │   └── dependencies.py           # FastAPI DI (DB session, current user, admin guard)
│   │   ├── api/
│   │   │   └── v1/                       # Versioned API router aggregator & health endpoints
│   │   ├── models/                       # SQLAlchemy DeclarativeBase, mixins & model registry
│   │   ├── schemas/                      # Shared Pydantic base models, pagination & envelopes
│   │   ├── repositories/                 # Generic BaseRepository & transaction helpers
│   │   ├── services/                     # External provider adapters (Cloudinary, Razorpay, Mail)
│   │   ├── modules/                      # 15 independent vertical domain modules
│   │   │   ├── auth/                     # Registration, login, JWT refresh, password reset
│   │   │   ├── users/                    # Profile, addresses, roles
│   │   │   ├── products/                 # Products, variants, images, search & filtering
│   │   │   ├── categories/               # Hierarchical product categories
│   │   │   ├── collections/              # Curated & limited edition drops
│   │   │   ├── college_edition/          # Colleges, campus drops & verified merch
│   │   │   ├── cart/                     # Guest/user carts & price calculation
│   │   │   ├── orders/                   # Checkout, order lifecycle & status history
│   │   │   ├── payments/                 # Razorpay order creation, signature & webhooks
│   │   │   ├── inventory/                # Stock tracking, reservations & ledger movements
│   │   │   ├── reviews/                  # Verified product reviews & ratings
│   │   │   ├── custom_designs/           # Blanks, uploads, text layers, pricing, approvals
│   │   │   ├── bulk_orders/              # Bulk inquiries, tiered quotes & production status
│   │   │   ├── notifications/            # Email, in-app & status alert dispatch
│   │   │   └── admin/                    # Discounts, analytics, customer & ops endpoints
│   │   ├── workers/                      # Celery app & background task definitions
│   │   │   ├── celery_app.py             # Celery broker/backend config & beat schedule
│   │   │   └── tasks/                    # Email, image processing, inventory expiry tasks
│   │   └── utils/                        # Pure helpers (slugs, SKUs, paise math, validators)
│   └── tests/
│       ├── unit/                         # Pure service, pricing & utility unit tests
│       ├── integration/                  # PostgreSQL + Redis repository & transaction tests
│       └── e2e/                          # Full FastAPI TestClient / HTTPX flow tests
│
├── shared/                               # Framework-agnostic contracts & brand constants
│   ├── constants/                        # Shared enums (order states, sizes, roles)
│   ├── contracts/                        # OpenAPI snapshot & JSON schema contracts
│   └── design-tokens/                    # Canonical SQUARE colour & typography tokens
│
├── infrastructure/                       # Deployment, container & hosting configs
│   ├── docker/
│   │   ├── docker-compose.yml            # Local full-stack (Postgres, Redis, API, Worker, Web)
│   │   ├── docker-compose.prod.yml       # Production-like container overrides
│   │   ├── nginx/                        # Reverse proxy config (optional local/VPS)
│   │   └── postgres/                     # DB init extensions (pg_trgm, uuid-ossp)
│   ├── render/                           # Render Blueprint (API, Celery worker, Redis, DB)
│   └── vercel/                           # Vercel build & security header configuration
│
└── docs/                                 # Architectural & engineering documentation
    ├── architecture.md                   # System architecture, security & phase roadmap
    ├── folder-structure.md               # This directory reference
    ├── database-schema.md                # Normalized PostgreSQL schema & ER diagram
    ├── api-endpoints.md                  # REST API v1 contract specification
    └── adr/                              # Architecture Decision Records
```

---

## 2. Explanation of Every Major Directory

### Top-Level Directories

| Directory | Purpose |
| :--- | :--- |
| `/frontend` | Independent Next.js 15+ (App Router) React application written in strict TypeScript. Owns all presentation, editorial layouts, interactive customizer UI, client-side Zustand state, and TanStack Query caching. Communicates with `/backend` strictly over REST JSON APIs. |
| `/backend` | Independent Python FastAPI modular monolith + Celery worker suite. Owns all business rules, pricing integrity, PostgreSQL persistence, Redis caching/rate-limiting, Razorpay verification, and Cloudinary signed uploads. |
| `/shared` | Non-executable shared reference assets: canonical design tokens (palette, typography scale), shared domain enum definitions (e.g., `OrderStatus`, `DesignApprovalStatus`, `UserRole`), and exported OpenAPI schemas used to keep frontend types aligned without coupling runtimes. |
| `/infrastructure` | Deployment-as-code assets: Dockerfiles/Compose files for local development, Render blueprints for backend/worker hosting, Vercel config for frontend edge delivery, and Postgres initialization scripts. |
| `/docs` | Living technical specifications: system architecture, normalized database schema, REST API reference, and Architecture Decision Records (ADRs). |

---

### Backend Directory Breakdown (`/backend/app`)

The backend combines a clean **technical foundation** (`core`, `api`, `models`, `schemas`, `repositories`, `services`, `workers`, `utils`) with **15 isolated vertical domain modules** inside `modules/`:

| Directory | Responsibility |
| :--- | :--- |
| `core/` | Application-wide singletons and cross-cutting concerns: typed settings (`config.py`), SQLAlchemy async engine/session lifecycle (`database.py`), Redis client (`redis.py`), Argon2id/JWT security (`security.py`), sliding-window rate limiter (`rate_limit.py`), structured JSON logger (`logging.py`), and exception mappers (`exceptions.py`). |
| `api/` | Aggregates all module routers under `/api/v1`, exposes `/health` and `/ready` probes, and registers global middleware (CORS, request ID, timing). |
| `models/` | Holds SQLAlchemy `DeclarativeBase`, shared mixins (`UUIDPrimaryKeyMixin`, `TimestampMixin`), and imports all module models so Alembic detects every table automatically. |
| `schemas/` | Shared Pydantic v2 schemas: `PaginatedResponse[T]`, `ErrorResponse`, `MessageResponse`, and strict base configuration (`from_attributes=True`). |
| `repositories/` | Generic `BaseRepository[ModelT]` encapsulating common CRUD, pagination, and explicit row-locking (`with_for_update`) helpers so modules avoid duplicating boilerplate SQLAlchemy queries. |
| `services/` | Infrastructure adapters for third-party APIs (Razorpay SDK wrapper, Cloudinary signed upload & transformation helper, transactional email/SMS provider). Business logic lives in `modules/<name>/service.py`, not here. |
| `modules/` | **15 independent domain modules**. Each module owns its own `models.py`, `schemas.py`, `repository.py`, `service.py`, and `router.py` (plus optional `exceptions.py` / `constants.py`). Cross-module communication happens via service interfaces or domain events rather than reaching directly into another module's tables. |
| `workers/` | Celery application setup (`celery_app.py`) and asynchronous task queues (`tasks/`) for email notifications, print-ready asset validation/thumbnailing, expired inventory reservation cleanup, and analytics rollups. |
| `utils/` | Stateless, side-effect-free utility functions: slug generation, SKU formatting, integer paise currency conversion, image MIME/dimension checks, and safe pagination bounds. |

---

### Frontend Directory Breakdown (`/frontend/src`)

| Directory | Responsibility |
| :--- | :--- |
| `app/` | Next.js App Router file-system routing separated into four clean route groups: `(storefront)` for public shopping and customizer, `(auth)` for sign-in/recovery, `(account)` for customer self-service, and `(admin)` for internal operations. |
| `components/` | Reusable UI layer split by domain: `ui/` (customized shadcn/ui primitives), `layout/` (navigation, cart drawer, footer), `motion/` (Framer Motion editorial reveals), `storefront/` (product grids, lookbooks), `customizer/` (live T-shirt canvas & layer controls), and `admin/` (tables, approval workflows, charts). |
| `hooks/` | Custom React hooks wrapping TanStack Query (`useProducts`, `useCart`, `useCustomDesigns`) and UI utilities (`useDebounce`, `useMediaQuery`). |
| `lib/` | Core client utilities: typed fetch wrapper with automatic JWT refresh and correlation IDs, Razorpay checkout script loader, and formatting helpers (INR currency, dates). |
| `stores/` | Minimal Zustand stores strictly for ephemeral client state: cart drawer open/close + guest cart token, customizer canvas state (front/back placement, text layers, selected blank), and auth user hydration state. Server state stays in TanStack Query. |
| `types/` | TypeScript interfaces mirroring backend Pydantic schemas and shared enum constants. |
| `styles/` | Tailwind CSS variables and typography definitions enforcing the SQUARE colour palette (`#F8F7F4`, `#171717`, `#343434`, `#E9E7E2`, `#C6F135`). |
