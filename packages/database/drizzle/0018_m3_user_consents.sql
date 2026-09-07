-- M3: User consents table
-- Stores granular consent records per user for clinical & legal compliance.
-- Additive only — no existing tables modified.

CREATE TABLE IF NOT EXISTS user_consents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  consent_type varchar(100) NOT NULL,
  granted      boolean NOT NULL,
  version      varchar(50),
  created_at   timestamp with time zone NOT NULL DEFAULT now()
);

-- Index for fast per-user consent lookups
CREATE INDEX IF NOT EXISTS idx_user_consents_user_id
  ON user_consents (user_id);

-- Index for querying by consent type across all users (compliance reports)
CREATE INDEX IF NOT EXISTS idx_user_consents_type
  ON user_consents (consent_type);
