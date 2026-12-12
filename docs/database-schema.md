# SQUARE — PostgreSQL Database Schema Design

## 1. Design Conventions & Integrity Rules

1. **Primary Keys:** `UUID` (v7-compatible time-ordered or v4 generated via `gen_random_uuid()`) across all domain tables to prevent enumeration attacks and support distributed ID generation.
2. **Monetary Values:** Stored strictly as **`BIGINT` in paise** (`1 INR = 100 paise`, e.g., `₹1,499.00` → `149900`). Floating-point types are prohibited for financial data.
3. **Timestamps:** All timestamps use `TIMESTAMPTZ` in UTC (`created_at`, `updated_at`).
4. **Normalization:** 3NF across catalogue, variants, inventory, orders, custom designs, and bulk orders. Historical snapshots (e.g. `product_title_snapshot`, `unit_price_paise`, `shipping_address_snapshot`) are intentionally frozen on `order_items` and `orders` at checkout time so future catalogue edits never corrupt historical invoices.
5. **Concurrency & Transactions:**
   - Inventory updates and checkout stock deductions acquire row-level locks (`SELECT ... FOR UPDATE`) on `inventory_levels` in deterministic `variant_id` ascending order to eliminate deadlocks.
   - Payment webhooks and checkout endpoints enforce idempotency via unique keys (`idempotency_key`, `razorpay_event_id`, `razorpay_payment_id`).

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    users ||--o{ user_addresses : "has"
    users ||--o{ refresh_tokens : "holds"
    users ||--o{ carts : "owns"
    users ||--o{ orders : "places"
    users ||--o{ reviews : "writes"
    users ||--o{ custom_designs : "creates"
    users ||--o{ bulk_order_requests : "submits"
    users ||--o{ notifications : "receives"

    categories ||--o{ categories : "parent_of"
    categories ||--o{ products : "categorizes"
    collections ||--o{ product_collections : "curates"
    products ||--o{ product_collections : "in"
    colleges ||--o{ college_edition_drops : "hosts"
    college_edition_drops ||--o{ products : "features"

    products ||--o{ product_variants : "has"
    products ||--o{ product_images : "shows"
    products ||--o{ reviews : "receives"
    product_variants ||--|| inventory_levels : "tracked_by"
    product_variants ||--o{ inventory_reservations : "reserved_in"
    product_variants ||--o{ inventory_movements : "audited_by"

    carts ||--o{ cart_items : "contains"
    product_variants ||--o{ cart_items : "ready_made"
    custom_designs ||--o{ cart_items : "custom_print"

    custom_design_templates ||--o{ custom_designs : "bases"
    custom_designs ||--o{ custom_design_assets : "uses"
    custom_designs ||--o{ custom_design_approvals : "reviewed_by"

    discounts ||--o{ orders : "applied_to"
    discounts ||--o{ discount_usages : "tracks"
    orders ||--o{ order_items : "line_items"
    orders ||--o{ order_status_history : "timeline"
    orders ||--o{ payments : "paid_via"
    payments ||--o{ refunds : "refunded_via"

    bulk_order_requests ||--o{ bulk_order_quotes : "quoted_with"
    bulk_order_requests ||--o{ bulk_order_status_history : "tracks"
```

---

## 3. Table Specifications by Module

### 3.1 Authentication & Users (`auth`, `users`)

#### `users`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK, DEFAULT gen_random_uuid()` | |
| `email` | `CITEXT` | `UNIQUE, NOT NULL` | Case-insensitive email |
| `phone` | `VARCHAR(20)` | `UNIQUE, NULL` | E.164 format (e.g. `+9198...`) |
| `password_hash` | `TEXT` | `NOT NULL` | Argon2id hash |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | |
| `role` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'customer'` | `CHECK (role IN ('customer','designer_reviewer','admin','super_admin'))` |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | |
| `is_verified` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Email verification status |
| `last_login_at` | `TIMESTAMPTZ` | `NULL` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL, DEFAULT NOW()` | |

- **Indexes:** `idx_users_role (role)`, `idx_users_created_at (created_at DESC)`.

#### `user_addresses`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE CASCADE, NOT NULL` | |
| `label` | `VARCHAR(40)` | `NOT NULL` | e.g., `Hostel`, `Home`, `Office` |
| `recipient_name` | `VARCHAR(120)` | `NOT NULL` | |
| `phone` | `VARCHAR(20)` | `NOT NULL` | |
| `line1` | `VARCHAR(200)` | `NOT NULL` | |
| `line2` | `VARCHAR(200)` | `NULL` | |
| `city` | `VARCHAR(80)` | `NOT NULL` | |
| `state` | `VARCHAR(80)` | `NOT NULL` | |
| `postal_code` | `VARCHAR(12)` | `NOT NULL` | |
| `country` | `CHAR(2)` | `NOT NULL, DEFAULT 'IN'` | ISO 3166-1 alpha-2 |
| `is_default` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

- **Indexes:** `idx_user_addresses_user (user_id)`, partial unique `uq_user_default_address (user_id) WHERE is_default = TRUE`.

#### `refresh_tokens`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE CASCADE, NOT NULL` | |
| `token_hash` | `CHAR(64)` | `UNIQUE, NOT NULL` | SHA-256 of opaque refresh token |
| `family_id` | `UUID` | `NOT NULL` | Enables rotation reuse detection |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | |
| `revoked_at` | `TIMESTAMPTZ` | `NULL` | |
| `user_agent` | `TEXT` | `NULL` | |
| `ip_address` | `INET` | `NULL` | |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | |

- **Indexes:** `idx_refresh_tokens_user (user_id)`, `idx_refresh_tokens_family (family_id)`.

---

### 3.2 Catalogue, Categories, Collections & College Edition (`products`, `categories`, `collections`, `college_edition`)

#### `categories`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `parent_id` | `UUID` | `FK -> categories(id) ON DELETE SET NULL, NULL` | Self-referencing hierarchy |
| `name` | `VARCHAR(100)` | `NOT NULL` | |
| `slug` | `VARCHAR(120)` | `UNIQUE, NOT NULL` | |
| `description` | `TEXT` | `NULL` | |
| `image_url` | `TEXT` | `NULL` | |
| `sort_order` | `INTEGER` | `NOT NULL, DEFAULT 0` | |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | |

#### `collections`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `title` | `VARCHAR(140)` | `NOT NULL` | |
| `slug` | `VARCHAR(160)` | `UNIQUE, NOT NULL` | |
| `subtitle` | `VARCHAR(255)` | `NULL` | |
| `description` | `TEXT` | `NULL` | |
| `hero_image_url` | `TEXT` | `NULL` | |
| `is_limited_drop` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | |
| `starts_at` / `ends_at` | `TIMESTAMPTZ` | `NULL` | Drop window |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | |

#### `colleges`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `name` | `VARCHAR(180)` | `NOT NULL` | |
| `short_code` | `VARCHAR(24)` | `UNIQUE, NOT NULL` | e.g., `IITB`, `BITS`, `DU-SRCC` |
| `slug` | `VARCHAR(180)` | `UNIQUE, NOT NULL` | |
| `city` | `VARCHAR(80)` | `NOT NULL` | |
| `state` | `VARCHAR(80)` | `NOT NULL` | |
| `crest_image_url` | `TEXT` | `NULL` | |
| `accent_hex` | `CHAR(7)` | `NULL` | |
| `is_verified` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | |

#### `college_edition_drops`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `college_id` | `UUID` | `FK -> colleges(id) ON DELETE CASCADE, NOT NULL` | |
| `title` | `VARCHAR(160)` | `NOT NULL` | e.g., `Mood Indigo '26 Capsule` |
| `slug` | `VARCHAR(180)` | `UNIQUE, NOT NULL` | |
| `batch_year` | `SMALLINT` | `NULL` | |
| `banner_url` | `TEXT` | `NULL` | |
| `drop_starts_at` / `drop_ends_at` | `TIMESTAMPTZ` | `NULL` | |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | |

#### `products`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `category_id` | `UUID` | `FK -> categories(id) ON DELETE RESTRICT, NOT NULL` | |
| `college_drop_id` | `UUID` | `FK -> college_edition_drops(id) ON DELETE SET NULL, NULL` | Set for College Edition merch |
| `title` | `VARCHAR(180)` | `NOT NULL` | |
| `slug` | `VARCHAR(200)` | `UNIQUE, NOT NULL` | |
| `sku_prefix` | `VARCHAR(40)` | `UNIQUE, NOT NULL` | |
| `description` | `TEXT` | `NOT NULL` | |
| `fabric_gsm` | `SMALLINT` | `NULL` | e.g., `240` GSM heavy French Terry |
| `fit_type` | `VARCHAR(40)` | `NOT NULL` | `oversized`, `boxy`, `regular`, `relaxed` |
| `base_price_paise` | `BIGINT` | `NOT NULL, CHECK (base_price_paise > 0)` | |
| `compare_at_price_paise` | `BIGINT` | `NULL, CHECK (compare_at_price_paise IS NULL OR compare_at_price_paise >= base_price_paise)` | |
| `is_customizable_blank` | `BOOLEAN` | `NOT NULL, DEFAULT FALSE` | Whether usable as custom print base |
| `status` | `VARCHAR(20)` | `NOT NULL, DEFAULT 'draft'` | `CHECK (status IN ('draft','active','archived'))` |
| `avg_rating` | `NUMERIC(3,2)` | `NOT NULL, DEFAULT 0.00` | Denormalized read optimization |
| `review_count` | `INTEGER` | `NOT NULL, DEFAULT 0` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

- **Indexes:** `idx_products_category_status (category_id, status)`, `idx_products_college_drop (college_drop_id)`, `idx_products_custom_blank (is_customizable_blank) WHERE is_customizable_blank = TRUE`, GIN trigram index `idx_products_title_trgm` on `title`.

#### `product_collections` (M:N join)
- `product_id` (`FK -> products(id) ON DELETE CASCADE`), `collection_id` (`FK -> collections(id) ON DELETE CASCADE`), `sort_order` (`INT`), `PK (product_id, collection_id)`.

#### `product_variants`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `product_id` | `UUID` | `FK -> products(id) ON DELETE CASCADE, NOT NULL` | |
| `sku` | `VARCHAR(64)` | `UNIQUE, NOT NULL` | e.g., `SQ-OVS-BLK-L` |
| `size` | `VARCHAR(16)` | `NOT NULL` | `XS`, `S`, `M`, `L`, `XL`, `XXL` |
| `color_name` | `VARCHAR(50)` | `NOT NULL` | e.g., `Obsidian Black` |
| `color_hex` | `CHAR(7)` | `NOT NULL` | e.g., `#171717` |
| `price_override_paise` | `BIGINT` | `NULL, CHECK (price_override_paise IS NULL OR price_override_paise > 0)` | |
| `weight_grams` | `INTEGER` | `NOT NULL, DEFAULT 280` | For shipping weight calc |
| `is_active` | `BOOLEAN` | `NOT NULL, DEFAULT TRUE` | |

- **Constraints & Indexes:** `UNIQUE (product_id, size, color_name)`, `idx_variants_product (product_id)`.

#### `product_images`
- `id` (`UUID PK`), `product_id` (`FK -> products(id) ON DELETE CASCADE`), `variant_color` (`VARCHAR(50) NULL`), `cloudinary_public_id` (`TEXT NOT NULL`), `url` (`TEXT NOT NULL`), `alt_text` (`VARCHAR(200)`), `sort_order` (`INT DEFAULT 0`), `is_primary` (`BOOLEAN DEFAULT FALSE`).

---

### 3.3 Inventory (`inventory`)

#### `inventory_levels`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `variant_id` | `UUID` | `PK, FK -> product_variants(id) ON DELETE CASCADE` | 1:1 with variant |
| `quantity_on_hand` | `INTEGER` | `NOT NULL, DEFAULT 0, CHECK (quantity_on_hand >= 0)` | Physical stock |
| `quantity_reserved` | `INTEGER` | `NOT NULL, DEFAULT 0, CHECK (quantity_reserved >= 0)` | Active checkout holds |
| `low_stock_threshold` | `INTEGER` | `NOT NULL, DEFAULT 10` | Triggers admin alert |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |
| **Constraint** | | `CHECK (quantity_reserved <= quantity_on_hand)` | Prevents overselling at DB layer |

#### `inventory_reservations`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `variant_id` | `UUID` | `FK -> product_variants(id) ON DELETE CASCADE, NOT NULL` | |
| `order_id` | `UUID` | `FK -> orders(id) ON DELETE CASCADE, NOT NULL` | |
| `quantity` | `INTEGER` | `NOT NULL, CHECK (quantity > 0)` | |
| `status` | `VARCHAR(20)` | `NOT NULL` | `active`, `committed`, `released`, `expired` |
| `expires_at` | `TIMESTAMPTZ` | `NOT NULL` | 15-min checkout hold |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL` | |

- **Indexes:** `idx_reservations_expiry (status, expires_at) WHERE status = 'active'`.

#### `inventory_movements` (Immutable Audit Ledger)
- `id` (`UUID PK`), `variant_id` (`FK -> product_variants(id)`), `delta` (`INTEGER NOT NULL`), `reason` (`VARCHAR(40) NOT NULL` — `restock`, `order_commit`, `order_cancel`, `manual_adjustment`, `return`), `reference_id` (`UUID NULL`), `actor_id` (`UUID FK -> users(id) NULL`), `notes` (`TEXT`), `created_at` (`TIMESTAMPTZ`).

---

### 3.4 Custom T-Shirt Printing (`custom_designs`)

#### `custom_design_templates` (Print Zones & Pricing Rules per Blank)
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `product_id` | `UUID` | `FK -> products(id) ON DELETE CASCADE, UNIQUE, NOT NULL` | Blank garment |
| `print_methods` | `TEXT[]` | `NOT NULL` | e.g., `{'DTG','SCREEN','PUFF','EMBROIDERY'}` |
| `front_zone_json` | `JSONB` | `NOT NULL` | `{x, y, width, height, max_dpi}` |
| `back_zone_json` | `JSONB` | `NULL` | |
| `sleeve_zone_json` | `JSONB` | `NULL` | |
| `base_print_fee_paise` | `BIGINT` | `NOT NULL, DEFAULT 25000` | |
| `extra_side_fee_paise` | `BIGINT` | `NOT NULL, DEFAULT 15000` | |
| `text_layer_fee_paise` | `BIGINT` | `NOT NULL, DEFAULT 5000` | |

#### `custom_designs`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE SET NULL, NULL` | Supports guest session token |
| `session_token` | `VARCHAR(64)` | `NULL` | |
| `blank_variant_id` | `UUID` | `FK -> product_variants(id) ON DELETE RESTRICT, NOT NULL` | Selected blank + size + color |
| `title` | `VARCHAR(140)` | `NOT NULL, DEFAULT 'Untitled Design'` | |
| `print_method` | `VARCHAR(24)` | `NOT NULL, DEFAULT 'DTG'` | |
| `design_spec_json` | `JSONB` | `NOT NULL` | Canvas layers (placement, coords, scale, rotation, custom text, font, color) |
| `preview_front_url` | `TEXT` | `NULL` | Rendered composite mockup URL |
| `preview_back_url` | `TEXT` | `NULL` | |
| `calculated_unit_price_paise` | `BIGINT` | `NOT NULL, CHECK (calculated_unit_price_paise > 0)` | Authoritative backend price |
| `approval_status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'draft'` | `draft`, `pending_review`, `approved`, `changes_requested`, `rejected` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

- **Indexes:** `idx_custom_designs_user (user_id)`, `idx_custom_designs_approval (approval_status, created_at)`.

#### `custom_design_assets`
- `id` (`UUID PK`), `custom_design_id` (`FK -> custom_designs(id) ON DELETE CASCADE`), `cloudinary_public_id` (`TEXT NOT NULL`), `original_url` (`TEXT NOT NULL`), `mime_type` (`VARCHAR(40)`), `width_px` (`INT`), `height_px` (`INT`), `dpi` (`INT NULL`), `file_size_bytes` (`BIGINT`), `created_at` (`TIMESTAMPTZ`).

#### `custom_design_approvals`
- `id` (`UUID PK`), `custom_design_id` (`FK -> custom_designs(id) ON DELETE CASCADE`), `reviewer_id` (`FK -> users(id) ON DELETE SET NULL`), `decision` (`VARCHAR(30) NOT NULL`), `feedback` (`TEXT NULL`), `created_at` (`TIMESTAMPTZ`).

---

### 3.5 Bulk Orders (`bulk_orders`)

#### `bulk_order_requests`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `request_number` | `VARCHAR(32)` | `UNIQUE, NOT NULL` | e.g., `SQ-BLK-2026-0042` |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE SET NULL, NULL` | |
| `organization_name` | `VARCHAR(160)` | `NOT NULL` | College club / fest / company |
| `contact_name` | `VARCHAR(120)` | `NOT NULL` | |
| `contact_email` | `CITEXT` | `NOT NULL` | |
| `contact_phone` | `VARCHAR(20)` | `NOT NULL` | |
| `blank_product_id` | `UUID` | `FK -> products(id) ON DELETE RESTRICT, NOT NULL` | |
| `custom_design_id` | `UUID` | `FK -> custom_designs(id) ON DELETE SET NULL, NULL` | Optional attached studio design |
| `size_breakdown_json` | `JSONB` | `NOT NULL` | `{"S": 20, "M": 50, "L": 40, "XL": 15}` |
| `total_quantity` | `INTEGER` | `NOT NULL, CHECK (total_quantity >= 15)` | Minimum bulk MOQ = 15 |
| `target_delivery_date` | `DATE` | `NULL` | |
| `notes` | `TEXT` | `NULL` | |
| `status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'submitted'` | `submitted`, `under_review`, `quoted`, `quote_accepted`, `in_production`, `quality_check`, `dispatched`, `completed`, `cancelled` |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

#### `bulk_order_quotes`
- `id` (`UUID PK`), `bulk_order_id` (`FK -> bulk_order_requests(id) ON DELETE CASCADE`), `version` (`INT NOT NULL`), `unit_price_paise` (`BIGINT NOT NULL`), `setup_fee_paise` (`BIGINT NOT NULL DEFAULT 0`), `total_paise` (`BIGINT NOT NULL`), `valid_until` (`TIMESTAMPTZ NOT NULL`), `status` (`VARCHAR(20)` — `sent`, `accepted`, `declined`, `expired`), `created_by` (`UUID FK -> users(id)`), `created_at` (`TIMESTAMPTZ`).

#### `bulk_order_status_history`
- `id` (`UUID PK`), `bulk_order_id` (`FK -> bulk_order_requests(id) ON DELETE CASCADE`), `from_status` (`VARCHAR(30)`), `to_status` (`VARCHAR(30) NOT NULL`), `note` (`TEXT`), `changed_by` (`UUID FK -> users(id) NULL`), `created_at` (`TIMESTAMPTZ`).

---

### 3.6 Cart, Discounts, Orders, Payments & Reviews (`cart`, `orders`, `payments`, `reviews`, `admin`)

#### `carts` & `cart_items`
- **`carts`**: `id` (`UUID PK`), `user_id` (`UUID UNIQUE FK -> users(id) ON DELETE CASCADE NULL`), `guest_token` (`VARCHAR(64) UNIQUE NULL`), `expires_at` (`TIMESTAMPTZ`), `created_at` / `updated_at`. (`CHECK (user_id IS NOT NULL OR guest_token IS NOT NULL)`).
- **`cart_items`**: `id` (`UUID PK`), `cart_id` (`FK -> carts(id) ON DELETE CASCADE`), `item_type` (`VARCHAR(20)` — `ready_made` | `custom_print`), `variant_id` (`FK -> product_variants(id) NOT NULL`), `custom_design_id` (`FK -> custom_designs(id) NULL`), `quantity` (`INT CHECK (quantity > 0)`), `created_at` / `updated_at`.
  - Constraint: `CHECK ((item_type = 'ready_made' AND custom_design_id IS NULL) OR (item_type = 'custom_print' AND custom_design_id IS NOT NULL))`.

#### `discounts` & `discount_usages`
- **`discounts`**: `id` (`UUID PK`), `code` (`CITEXT UNIQUE NOT NULL`), `discount_type` (`VARCHAR(20)` — `percentage` | `fixed_paise`), `value` (`BIGINT NOT NULL CHECK (value > 0)`), `min_order_paise` (`BIGINT DEFAULT 0`), `max_discount_paise` (`BIGINT NULL`), `usage_limit` (`INT NULL`), `used_count` (`INT NOT NULL DEFAULT 0`), `starts_at` / `ends_at` (`TIMESTAMPTZ`), `is_active` (`BOOLEAN DEFAULT TRUE`).
- **`discount_usages`**: `id` (`UUID PK`), `discount_id` (`FK -> discounts(id)`), `user_id` (`FK -> users(id) NULL`), `order_id` (`FK -> orders(id) UNIQUE`), `applied_amount_paise` (`BIGINT NOT NULL`), `created_at` (`TIMESTAMPTZ`).

#### `orders`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `order_number` | `VARCHAR(32)` | `UNIQUE, NOT NULL` | e.g., `SQ-2026-000184` |
| `idempotency_key` | `VARCHAR(80)` | `UNIQUE, NOT NULL` | Prevents duplicate order creation |
| `user_id` | `UUID` | `FK -> users(id) ON DELETE SET NULL, NULL` | |
| `guest_email` | `CITEXT` | `NULL` | |
| `discount_id` | `UUID` | `FK -> discounts(id) ON DELETE SET NULL, NULL` | |
| `subtotal_paise` | `BIGINT` | `NOT NULL` | |
| `discount_paise` | `BIGINT` | `NOT NULL, DEFAULT 0` | |
| `shipping_paise` | `BIGINT` | `NOT NULL, DEFAULT 0` | |
| `tax_paise` | `BIGINT` | `NOT NULL, DEFAULT 0` | GST breakdown |
| `total_paise` | `BIGINT` | `NOT NULL, CHECK (total_paise >= 0)` | |
| `currency` | `CHAR(3)` | `NOT NULL, DEFAULT 'INR'` | |
| `shipping_address_snapshot` | `JSONB` | `NOT NULL` | Immutable address copy |
| `order_status` | `VARCHAR(30)` | `NOT NULL, DEFAULT 'pending_payment'` | `pending_payment`, `confirmed`, `in_print_queue`, `printing`, `quality_check`, `packed`, `shipped`, `delivered`, `cancelled`, `refunded` |
| `payment_status` | `VARCHAR(24)` | `NOT NULL, DEFAULT 'pending'` | `pending`, `authorized`, `captured`, `failed`, `refunded` |
| `tracking_number` | `VARCHAR(80)` | `NULL` | Courier AWB |
| `courier_name` | `VARCHAR(60)` | `NULL` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

- **Indexes:** `idx_orders_user_created (user_id, created_at DESC)`, `idx_orders_status (order_status, created_at DESC)`.

#### `order_items`
- `id` (`UUID PK`), `order_id` (`FK -> orders(id) ON DELETE CASCADE`), `item_type` (`VARCHAR(20)`), `variant_id` (`FK -> product_variants(id)`), `custom_design_id` (`FK -> custom_designs(id) NULL`), `product_title_snapshot` (`VARCHAR(180) NOT NULL`), `variant_label_snapshot` (`VARCHAR(80) NOT NULL`), `sku_snapshot` (`VARCHAR(64) NOT NULL`), `design_snapshot_json` (`JSONB NULL`), `quantity` (`INT NOT NULL CHECK (quantity > 0)`), `unit_price_paise` (`BIGINT NOT NULL`), `line_total_paise` (`BIGINT NOT NULL`), `production_status` (`VARCHAR(30) DEFAULT 'pending'`).

#### `order_status_history`
- `id` (`UUID PK`), `order_id` (`FK -> orders(id) ON DELETE CASCADE`), `from_status` (`VARCHAR(30)`), `to_status` (`VARCHAR(30) NOT NULL`), `note` (`TEXT`), `changed_by` (`UUID FK -> users(id) NULL`), `created_at` (`TIMESTAMPTZ`).

#### `payments`
| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PK` | |
| `order_id` | `UUID` | `FK -> orders(id) ON DELETE CASCADE, NOT NULL` | |
| `gateway` | `VARCHAR(24)` | `NOT NULL, DEFAULT 'razorpay'` | |
| `razorpay_order_id` | `VARCHAR(80)` | `UNIQUE, NOT NULL` | |
| `razorpay_payment_id` | `VARCHAR(80)` | `UNIQUE, NULL` | Enforces 1:1 payment deduplication |
| `razorpay_signature` | `TEXT` | `NULL` | Verified HMAC-SHA256 signature |
| `amount_paise` | `BIGINT` | `NOT NULL` | |
| `currency` | `CHAR(3)` | `NOT NULL, DEFAULT 'INR'` | |
| `status` | `VARCHAR(24)` | `NOT NULL, DEFAULT 'created'` | `created`, `authorized`, `captured`, `failed`, `refunded` |
| `method` | `VARCHAR(40)` | `NULL` | `upi`, `card`, `netbanking`, `wallet` |
| `failure_reason` | `TEXT` | `NULL` | |
| `verified_at` | `TIMESTAMPTZ` | `NULL` | |
| `created_at` / `updated_at` | `TIMESTAMPTZ` | `NOT NULL` | |

#### `payment_webhook_events` (Webhook Deduplication Log)
- `id` (`UUID PK`), `razorpay_event_id` (`VARCHAR(100) UNIQUE NOT NULL`), `event_type` (`VARCHAR(60) NOT NULL`), `payload_json` (`JSONB NOT NULL`), `processed_at` (`TIMESTAMPTZ NULL`), `status` (`VARCHAR(20)` — `received`, `processed`, `ignored`, `failed`), `created_at` (`TIMESTAMPTZ`).

#### `refunds`
- `id` (`UUID PK`), `payment_id` (`FK -> payments(id)`), `razorpay_refund_id` (`VARCHAR(80) UNIQUE NOT NULL`), `amount_paise` (`BIGINT NOT NULL`), `reason` (`TEXT`), `status` (`VARCHAR(24)`), `initiated_by` (`UUID FK -> users(id)`), `created_at` (`TIMESTAMPTZ`).

#### `reviews`
- `id` (`UUID PK`), `product_id` (`FK -> products(id) ON DELETE CASCADE`), `user_id` (`FK -> users(id) ON DELETE CASCADE`), `order_item_id` (`UUID FK -> order_items(id) NULL`), `rating` (`SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5)`), `title` (`VARCHAR(140)`), `body` (`TEXT`), `is_verified_purchase` (`BOOLEAN DEFAULT FALSE`), `is_approved` (`BOOLEAN DEFAULT TRUE`), `created_at` (`TIMESTAMPTZ`).
- Constraint: `UNIQUE (product_id, user_id)` (one review per user per product).

#### `notifications` & `audit_logs`
- **`notifications`**: `id` (`UUID PK`), `user_id` (`FK -> users(id) ON DELETE CASCADE`), `channel` (`VARCHAR(20)` — `in_app`, `email`, `sms`), `event_type` (`VARCHAR(60)`), `title` (`VARCHAR(160)`), `body` (`TEXT`), `metadata_json` (`JSONB`), `is_read` (`BOOLEAN DEFAULT FALSE`), `sent_at` (`TIMESTAMPTZ NULL`), `created_at` (`TIMESTAMPTZ`).
- **`audit_logs`**: `id` (`UUID PK`), `actor_id` (`UUID FK -> users(id) NULL`), `action` (`VARCHAR(80) NOT NULL`), `resource_type` (`VARCHAR(60) NOT NULL`), `resource_id` (`UUID NULL`), `diff_json` (`JSONB`), `ip_address` (`INET`), `created_at` (`TIMESTAMPTZ`).

---

## 4. Critical Transaction Boundaries

1. **Atomic Checkout & Stock Reservation (`POST /orders/checkout`):**
   - Runs inside a single PostgreSQL `SERIALIZABLE` or `READ COMMITTED` + `SELECT ... FOR UPDATE` transaction.
   - Checks `orders.idempotency_key` first; if found, returns existing order + Razorpay order without creating duplicates.
   - Locks `inventory_levels` rows sorted by `variant_id ASC`, verifies `(quantity_on_hand - quantity_reserved) >= requested_qty`, increments `quantity_reserved`, inserts `inventory_reservations` (`expires_at = NOW() + 15 min`), creates `orders` + `order_items`, and calls Razorpay Order API (or links payment intent).
2. **Idempotent Payment Verification & Webhook Handling:**
   - Both `/payments/verify` (client callback) and `/payments/webhook` (Razorpay server-to-server) lock the `payments` row (`SELECT ... FOR UPDATE`), verify HMAC-SHA256 signature, insert `razorpay_event_id` into `payment_webhook_events` (`ON CONFLICT DO NOTHING`), transition `payments.status` → `captured`, commit `inventory_reservations` → `committed` (decrementing `quantity_on_hand` and `quantity_reserved`, writing `inventory_movements`), and advance `orders.order_status` → `confirmed` (or `in_print_queue` if custom print items exist).
3. **Reservation Expiry Sweeper (Celery Beat):**
   - Runs every 2 minutes, finds `inventory_reservations WHERE status = 'active' AND expires_at < NOW()`, locks corresponding `inventory_levels`, releases `quantity_reserved`, and marks stale unpaid orders as `cancelled`.
