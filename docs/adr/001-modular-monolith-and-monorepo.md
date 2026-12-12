# ADR-001: Modular Monolith Backend & Independent Monorepo

**Status:** Accepted  
**Date:** 2026-12-08

## Context
SQUARE requires 15 distinct business domains (from ready-made e-commerce to custom printing approvals, bulk quoting, Razorpay payments, and admin analytics) while remaining maintainable by a lean engineering team and deployable independently to Vercel (frontend) and Render/AWS (backend).

## Decision
1. Structure the repository as a monorepo with strict runtime boundaries: `/frontend`, `/backend`, `/shared`, `/infrastructure`, `/docs`.
2. Implement `/backend` as a **Modular Monolith** in FastAPI: shared infrastructure in `core/`, `api/`, `repositories/`, `services/`, `workers/`, and 15 vertical modules under `modules/<domain>/`.
3. Cross-module operations invoke service interfaces within shared SQLAlchemy transactions rather than network RPCs or cross-module direct table queries.

## Consequences
- **Positive:** Single deployable API unit with ACID transactions across orders, inventory, and payments; clean extraction path if a module (e.g. print rendering) ever becomes a standalone service.
- **Guardrail:** Module import boundaries must be enforced in code reviews and tests.
