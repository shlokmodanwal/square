# SQUARE Infrastructure

This directory houses containerization and cloud deployment blueprints:

- `docker/`: Local full-stack Docker Compose definitions (`postgres`, `redis`, `backend`, `celery-worker`, `celery-beat`, `frontend`), Nginx reverse proxy configuration, and Postgres init scripts (`pg_trgm`, `citext`).
- `render/`: Render Blueprint (`render.yaml`) for deploying the FastAPI service, Celery background worker, Celery Beat scheduler, managed PostgreSQL, and managed Redis.
- `vercel/`: Vercel project configuration (`vercel.json`) with security headers and image optimization settings for the Next.js App Router storefront.
