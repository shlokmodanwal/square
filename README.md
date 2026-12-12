# SQUARE — Streetwear, College Edition & Custom Print Platform

SQUARE is a dual-channel e-commerce platform combining ready-made streetwear and College Edition merchandise with an interactive custom T-shirt printing & bulk order workflow.

## Monorepo Layout

- [`/frontend`](frontend/) — Next.js (App Router), React, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, Zustand, TanStack Query.
- [`/backend`](backend/) — Python FastAPI modular monolith, Pydantic v2, SQLAlchemy 2.0, Alembic, PostgreSQL, Redis, Celery.
- [`/shared`](shared/) — Shared domain constants, OpenAPI contracts, and canonical SQUARE design tokens.
- [`/infrastructure`](infrastructure/) — Docker Compose, Render, and Vercel deployment configurations.
- [`/docs`](docs/) — Architecture, folder structure, PostgreSQL schema, API specification, and ADRs.

## Architecture Documentation

- [System Architecture & Roadmap](docs/architecture.md)
- [Folder Structure & Directory Reference](docs/folder-structure.md)
- [PostgreSQL Database Schema](docs/database-schema.md)
- [REST API v1 Specification](docs/api-endpoints.md)
- [Architecture Decision Records](docs/adr/)

## Current Status

**Architecture Planning & Folder Structure Complete.**  
Next: **Phase 1 — Project Setup & Database Integration**.
