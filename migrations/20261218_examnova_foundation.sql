-- Apply manually to the ExamNova Neon database before deploying code that uses
-- admin sessions or durable checkout orders. Statements are safe to re-run.

CREATE TABLE IF NOT EXISTS public.admin_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS admin_sessions_admin_user_id_idx
  ON public.admin_sessions (admin_user_id);

CREATE INDEX IF NOT EXISTS admin_sessions_expires_at_idx
  ON public.admin_sessions (expires_at);

CREATE TABLE IF NOT EXISTS public.admin_login_attempts (
  email_hash TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  locked_until TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.exam_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_reference TEXT NOT NULL UNIQUE,
  transaction_reference TEXT UNIQUE,
  user_email VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  item_type VARCHAR(20) NOT NULL CHECK (item_type IN ('subject', 'bundle')),
  subject_id INTEGER,
  category_id INTEGER,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency CHAR(3) NOT NULL DEFAULT 'NGN',
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'paid', 'fulfilled', 'failed', 'expired', 'refunded')),
  access_starts_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  access_duration_hours INTEGER NOT NULL DEFAULT 24 CHECK (access_duration_hours BETWEEN 1 AND 8760),
  custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
  provider_payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at TIMESTAMPTZ,
  fulfilled_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS exam_orders_user_email_idx
  ON public.exam_orders (user_email, created_at DESC);

CREATE INDEX IF NOT EXISTS exam_orders_status_idx
  ON public.exam_orders (status, created_at);

CREATE TABLE IF NOT EXISTS public.exam_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  subject_id INTEGER NOT NULL,
  amount_minor BIGINT NOT NULL CHECK (amount_minor >= 0),
  pin_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (order_id, subject_id)
);

CREATE INDEX IF NOT EXISTS exam_order_items_order_id_idx
  ON public.exam_order_items (order_id);

CREATE TABLE IF NOT EXISTS public.exam_checkout_fields (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  field_key VARCHAR(64) NOT NULL UNIQUE,
  label VARCHAR(120) NOT NULL,
  field_type VARCHAR(20) NOT NULL CHECK (field_type IN ('text', 'email', 'tel', 'select', 'textarea')),
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.exam_order_fulfillments (
  order_id UUID PRIMARY KEY,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'fulfilled', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.contact_reply_access (
  contact_message_id INTEGER PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ
);

ALTER TABLE public.pins
  ADD COLUMN IF NOT EXISTS starts_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE public.pins
  ADD COLUMN IF NOT EXISTS order_id UUID;

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS order_id UUID;
