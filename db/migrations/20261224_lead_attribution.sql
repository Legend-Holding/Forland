-- LTC-1912: lead source tracking.
-- Additive and idempotent: safe to run more than once, no existing data is changed.
-- The app works before and after this runs (inserts skip columns that do not exist yet),
-- but attribution is only stored once it has been applied.

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['get_in_touch', 'request_quote', 'test_drive', 'service'] LOOP
    EXECUTE format('ALTER TABLE %I
      ADD COLUMN IF NOT EXISTS lead_source  text,
      ADD COLUMN IF NOT EXISTS utm_source   text,
      ADD COLUMN IF NOT EXISTS utm_medium   text,
      ADD COLUMN IF NOT EXISTS utm_campaign text,
      ADD COLUMN IF NOT EXISTS utm_term     text,
      ADD COLUMN IF NOT EXISTS utm_content  text,
      ADD COLUMN IF NOT EXISTS gclid        text,
      ADD COLUMN IF NOT EXISTS fbclid       text,
      ADD COLUMN IF NOT EXISTS referrer     text,
      ADD COLUMN IF NOT EXISTS landing_page text,
      ADD COLUMN IF NOT EXISTS form_page    text', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I (created_at)', t || '_created_at_idx', t);
  END LOOP;
END $$;

-- Backfill: existing QR-code quote requests.
UPDATE request_quote SET lead_source = 'qr' WHERE source = 'qr' AND lead_source IS NULL;
