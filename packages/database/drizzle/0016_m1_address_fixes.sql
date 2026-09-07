-- M1: Address system fixes
-- 1. Deduplicate any duplicate default-address flags per (user_id, type), keeping earliest
-- 2. Add partial unique index guaranteeing at most one default per user per type
-- 3. Migrate country 'UK' → 'GB'
-- 4. Change column default from 'UK' to 'GB'

-- Step 1: Deduplicate — for any user+type that has more than one is_default=true,
--         keep only the earliest (lowest createdAt), set the rest to false
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (
      PARTITION BY user_id, type
      ORDER BY created_at ASC, id ASC
    ) AS rn
  FROM user_addresses
  WHERE is_default = true
)
UPDATE user_addresses
SET is_default = false
WHERE id IN (
  SELECT id FROM ranked WHERE rn > 1
);

-- Step 2: Add partial unique index — at most one default per (user_id, type)
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_addresses_one_default_per_type
  ON user_addresses (user_id, type)
  WHERE is_default = true;

-- Step 3: Normalise existing 'UK' → 'GB'
UPDATE user_addresses SET country = 'GB' WHERE country = 'UK';

-- Step 4: Change column default to 'GB'
ALTER TABLE user_addresses ALTER COLUMN country SET DEFAULT 'GB';
