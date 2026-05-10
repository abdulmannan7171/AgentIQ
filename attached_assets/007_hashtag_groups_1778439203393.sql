-- ============================================================
-- Migration 007: Hashtag Groups
-- backend/db/migrations/007_hashtag_groups.sql
--
-- Run ONCE against Railway PostgreSQL.
-- Safe to re-run: all statements use IF NOT EXISTS.
-- ============================================================

-- ── hashtag_groups ────────────────────────────────────────────────────────────
-- Each group belongs to a customer and holds an ordered array of hashtags.
-- A group can be pinned to specific platforms (e.g. only Instagram + Facebook).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS hashtag_groups (
  id           SERIAL PRIMARY KEY,
  customer_id  INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  name         VARCHAR(100) NOT NULL,
  hashtags     JSONB        NOT NULL DEFAULT '[]'::jsonb,  -- ordered string[]
  platforms    JSONB        NOT NULL DEFAULT '[]'::jsonb,  -- [] = all platforms
  color        VARCHAR(20)  NOT NULL DEFAULT '#7C5CFC',    -- UI accent colour
  is_default   BOOLEAN      NOT NULL DEFAULT false,        -- one default per customer
  usage_count  INTEGER      NOT NULL DEFAULT 0,
  last_used_at TIMESTAMP,
  created_at   TIMESTAMP    NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMP    NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hashtag_groups_customer
  ON hashtag_groups (customer_id, created_at DESC);

-- Only one default group allowed per customer (partial unique index)
CREATE UNIQUE INDEX IF NOT EXISTS idx_hashtag_groups_one_default
  ON hashtag_groups (customer_id)
  WHERE is_default = true;

SELECT 'Migration 007 complete — hashtag_groups table created' AS status;
