# ADR-002: Integer Paise Monetary Representation & Idempotent Razorpay Processing

**Status:** Accepted  
**Date:** 2026-12-08

## Context
Floating-point arithmetic introduces rounding drift in discounts, GST, and bulk quotes. Additionally, payment gateways deliver webhooks at-least-once and browsers may fire both client verification and webhook callbacks simultaneously.

## Decision
1. Represent all monetary fields in PostgreSQL, Python, and JSON payloads as **integer paise** (`1 INR = 100 paise`).
2. Require an `Idempotency-Key` header on `POST /orders/checkout`, persisted uniquely on `orders.idempotency_key`.
3. Verify Razorpay signatures server-side using `hmac.compare_digest` over `order_id|payment_id` (checkout) and raw request bytes (webhook).
4. Deduplicate webhooks via `payment_webhook_events.razorpay_event_id` (`UNIQUE`) and row-lock `payments` (`SELECT ... FOR UPDATE`) before transitioning order or inventory state.

## Consequences
- Eliminates duplicate order creation, double stock deduction, and floating-point reconciliation discrepancies.
