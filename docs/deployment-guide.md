# SQUARE — Production Deployment & Operations Guide

## 1. Local Full-Stack Container Run

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local

docker compose -f infrastructure/docker/docker-compose.yml up --build
```

Run initial database seed inside the backend container:
```bash
docker compose -f infrastructure/docker/docker-compose.yml exec backend python -m app.scripts.seed
```

---

## 2. Backend Deployment (Render / AWS)

The Render blueprint is defined in [render.yaml](../infrastructure/render/render.yaml):
1. **Managed PostgreSQL 16:** Ensure extensions `pgcrypto`, `citext`, and `pg_trgm` are enabled (`alembic upgrade head` creates them automatically in `0001_initial_schema.py`).
2. **Managed Redis 7:** Used for API rate limiting, catalogue caching, and Celery broker/results.
3. **Web Service (`square-api`):**
   - Start command: `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 2`
   - Health check path: `/api/v1/health` (and `/api/v1/ready` to verify Postgres + Redis).
4. **Celery Worker & Beat (`square-celery-worker`):**
   - Worker: `celery -A app.workers.celery_app:celery_app worker --loglevel=info --concurrency=2`
   - Beat: `celery -A app.workers.celery_app:celery_app beat --loglevel=info` (expires stale 15-minute checkout inventory holds every 2 minutes).

### Required Production Secrets
- `APP_ENV=production`
- `JWT_SECRET_KEY` (64+ char random hex)
- `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax` (or `none` if frontend and API are on distinct domains)
- `CORS_ORIGINS=https://your-vercel-domain.com`
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

---

## 3. Frontend Deployment (Vercel)

1. Connect `/frontend` root directory in Vercel (uses [vercel.json](../infrastructure/vercel/vercel.json)).
2. Configure environment variables:
   - `NEXT_PUBLIC_API_BASE_URL=https://api.your-domain.com/api/v1`
   - `INTERNAL_API_BASE_URL=https://api.your-domain.com/api/v1`
   - `NEXT_PUBLIC_SITE_URL=https://your-domain.com`
   - `NEXT_PUBLIC_RAZORPAY_KEY_ID`
   - `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`

---

## 4. Razorpay Webhook Setup

In the Razorpay Dashboard → **Webhooks**:
- **URL:** `https://api.your-domain.com/api/v1/payments/razorpay/webhook`
- **Secret:** Set identical value in `RAZORPAY_WEBHOOK_SECRET`
- **Active Events:** `payment.captured`, `payment.failed`, `refund.processed`
