-- Placement Prep Tracker: PostgreSQL / Neon initial schema
-- Apply only after creating the Neon database and configuring DATABASE_URL.
-- All student-owned records are scoped by student_id. Server APIs must authenticate
-- the caller and enforce ownership on every query; never trust a client-supplied student_id.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_subject TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student','admin')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS student_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES app_users(id) ON DELETE CASCADE,
  student_code TEXT UNIQUE,
  full_name TEXT NOT NULL,
  college TEXT,
  course TEXT,
  specialization TEXT,
  graduation_year INTEGER,
  profile_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS student_settings (
  student_id UUID PRIMARY KEY REFERENCES student_profiles(id) ON DELETE CASCADE,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  targets JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS practice_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  section TEXT NOT NULL CHECK (section IN ('aptitude','versant','gd','gk','interview','erp')),
  activity TEXT NOT NULL,
  score NUMERIC(6,2),
  max_score NUMERIC(6,2),
  accuracy NUMERIC(6,2),
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  attempt_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  source TEXT NOT NULL DEFAULT 'tracker',
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS versant_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL CHECK (activity_type IN ('reading_aloud','repeat','sentence_building','conversation','listening','writing','other')),
  prompt_text TEXT,
  transcript TEXT,
  score NUMERIC(6,2),
  fluency_score NUMERIC(6,2),
  pronunciation_score NUMERIC(6,2),
  pace_wpm NUMERIC(7,2),
  duration_seconds INTEGER CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  assessment JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pronunciation_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES versant_attempts(id) ON DELETE CASCADE,
  word TEXT NOT NULL,
  suggested_pronunciation TEXT,
  evidence TEXT,
  confidence NUMERIC(4,3) CHECK (confidence IS NULL OR confidence BETWEEN 0 AND 1),
  status TEXT NOT NULL DEFAULT 'practice_target' CHECK (status IN ('confirmed_error','practice_target','reviewed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS aptitude_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  chapter TEXT NOT NULL,
  topic TEXT,
  questions_total INTEGER NOT NULL DEFAULT 0,
  correct_count INTEGER NOT NULL DEFAULT 0,
  first_attempt_correct INTEGER,
  score NUMERIC(6,2),
  duration_seconds INTEGER,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS gd_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  topic TEXT NOT NULL,
  transcript TEXT,
  overall_score NUMERIC(6,2),
  pov_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
  feedback JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS interview_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  interview_type TEXT,
  question TEXT NOT NULL,
  answer TEXT,
  score NUMERIC(6,2),
  feedback JSONB NOT NULL DEFAULT '{}'::jsonb,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS erp_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  module TEXT NOT NULL,
  topic TEXT,
  transaction_code TEXT,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','in_progress','completed')),
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, module, topic, transaction_code)
);

CREATE TABLE IF NOT EXISTS improvement_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  area TEXT NOT NULL,
  observation TEXT,
  action_steps JSONB NOT NULL DEFAULT '[]'::jsonb,
  target_date DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','paused')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS legacy_migrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  source_key TEXT NOT NULL,
  source_hash TEXT NOT NULL,
  imported_count INTEGER NOT NULL DEFAULT 0,
  migrated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, source_key, source_hash)
);

CREATE INDEX IF NOT EXISTS idx_practice_student_date ON practice_attempts(student_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_practice_section_date ON practice_attempts(student_id, section, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_versant_student_date ON versant_attempts(student_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_aptitude_student_date ON aptitude_attempts(student_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_gd_student_date ON gd_attempts(student_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_interview_student_date ON interview_attempts(student_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_erp_student_status ON erp_progress(student_id, status);

COMMIT;
