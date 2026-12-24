-- LTC-1912: news CMS and SEO fields.
-- Additive and idempotent: safe to run more than once. Existing posts keep working unchanged
-- (content_format defaults to 'text', so legacy plain-text posts render as before).
-- Run this BEFORE deploying the CMS code for slugs, scheduling metadata and the media library
-- to be available; the site itself keeps working if the code ships first.

BEGIN;

ALTER TABLE news_posts
  ADD COLUMN IF NOT EXISTS slug           text,
  ADD COLUMN IF NOT EXISTS content_format text        NOT NULL DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS image_alt      text,
  ADD COLUMN IF NOT EXISTS canonical_url  text,
  ADD COLUMN IF NOT EXISTS og_title       text,
  ADD COLUMN IF NOT EXISTS og_description text,
  ADD COLUMN IF NOT EXISTS og_image       text,
  ADD COLUMN IF NOT EXISTS noindex        boolean     NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS updated_at     timestamptz NOT NULL DEFAULT now();

-- Back-fill URL slugs from titles for posts that do not have one; duplicates get -2, -3, ...
DO $$
DECLARE
  r    record;
  base text;
  cand text;
  i    int;
BEGIN
  FOR r IN SELECT id, title FROM news_posts WHERE slug IS NULL ORDER BY created_at, id LOOP
    base := COALESCE(NULLIF(rtrim(left(trim(both '-' FROM regexp_replace(lower(r.title), '[^a-z0-9]+', '-', 'g')), 80), '-'), ''), 'post');
    cand := base;
    i := 1;
    WHILE EXISTS (SELECT 1 FROM news_posts WHERE slug = cand) LOOP
      i := i + 1;
      cand := base || '-' || i;
    END LOOP;
    UPDATE news_posts SET slug = cand WHERE id = r.id;
  END LOOP;
END $$;

-- Posts written in the new editor before this migration ran were saved as HTML without a format.
UPDATE news_posts
SET content_format = 'html'
WHERE content_format = 'text'
  AND content ~* '^\s*<(p|h[2-4]|ul|ol|blockquote|img|hr)[\s>/]';

CREATE UNIQUE INDEX IF NOT EXISTS news_posts_slug_key ON news_posts (slug);
CREATE INDEX IF NOT EXISTS news_posts_public_idx ON news_posts (published, published_at);

-- Media library
CREATE TABLE IF NOT EXISTS media_assets (
  id         bigserial   PRIMARY KEY,
  url        text        NOT NULL UNIQUE,
  filename   text,
  alt        text,
  mime_type  text,
  size_bytes integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Seed the library with images already used by posts
INSERT INTO media_assets (url, alt)
SELECT DISTINCT ON (image_url) image_url, image_alt
FROM news_posts
WHERE image_url IS NOT NULL AND image_url <> ''
ORDER BY image_url, created_at DESC
ON CONFLICT (url) DO NOTHING;

COMMIT;
