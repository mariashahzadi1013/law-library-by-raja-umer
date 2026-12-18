-- Law Library by Raja Umer — OPTIONAL Postgres schema for a future multi-user backend.
-- Not required to run or deploy Law Library by Raja Umer: the standalone app persists data in
-- the browser's localStorage. Use this only if you add accounts + a database
-- (e.g. Neon, Supabase, Vercel Postgres) so data syncs across devices/users.
-- Tables mirror the localStorage state shape in app.js (key: qanoon.v1).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT UNIQUE NOT NULL,
  display_name TEXT,
  role        TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'lawyer')),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS chat_history (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question   TEXT NOT NULL,
  answer     TEXT NOT NULL,
  mode       TEXT NOT NULL DEFAULT 'student' CHECK (mode IN ('student', 'lawyer')),
  is_demo    BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_chat_history_user ON chat_history(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS saved_questions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question   TEXT NOT NULL,
  answer     TEXT NOT NULL,
  mode       TEXT NOT NULL DEFAULT 'student' CHECK (mode IN ('student', 'lawyer')),
  tags       TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_saved_user ON saved_questions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_saved_tags ON saved_questions USING GIN(tags);

CREATE TABLE IF NOT EXISTS flashcard_progress (
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id    TEXT NOT NULL,               -- e.g. 'fc1' from the FLASHCARDS bank in app.js
  status     TEXT NOT NULL CHECK (status IN ('mastered', 'review')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, card_id)
);

CREATE TABLE IF NOT EXISTS irac_attempts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject     TEXT NOT NULL,
  prompt      TEXT NOT NULL,
  issue       TEXT NOT NULL DEFAULT '',
  rule        TEXT NOT NULL DEFAULT '',
  application TEXT NOT NULL DEFAULT '',
  conclusion  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_irac_user ON irac_attempts(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS case_drafts (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  matter_type TEXT NOT NULL,              -- Legal Notice, Plaint / Petition Outline, ...
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_drafts_user ON case_drafts(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS study_activity (
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  study_date DATE NOT NULL,
  PRIMARY KEY (user_id, study_date)
);
