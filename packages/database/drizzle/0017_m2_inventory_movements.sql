-- M2: Inventory movements ledger + reserved_quantity column + backfill
-- All additive changes - no destructive operations.

-- Step 1: Add reserved_quantity column to inventory table
ALTER TABLE inventory
  ADD COLUMN IF NOT EXISTS reserved_quantity integer NOT NULL DEFAULT 0;

-- Add CHECK constraint so reserved_quantity can never go negative
ALTER TABLE inventory
  DROP CONSTRAINT IF EXISTS chk_inventory_reserved_non_negative;
ALTER TABLE inventory
  ADD CONSTRAINT chk_inventory_reserved_non_negative
    CHECK (reserved_quantity >= 0);

-- Step 2: Create inventory_movements ledger table
CREATE TABLE IF NOT EXISTS inventory_movements (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id       uuid NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
  delta            integer NOT NULL,
  quantity_before  integer NOT NULL,
  quantity_after   integer NOT NULL,
  reason           text,
  source_type      varchar(50),
  source_id        varchar(255),
  actor_id         uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at       timestamp with time zone NOT NULL DEFAULT now()
);

-- Idempotency index: one movement row per (source_type, source_id, variant_id)
-- prevents duplicate ledger entries from webhook replays or retry logic.
CREATE UNIQUE INDEX IF NOT EXISTS idx_inventory_movements_idempotency
  ON inventory_movements (source_type, source_id, variant_id)
  WHERE source_type IS NOT NULL AND source_id IS NOT NULL;

-- Performance index on variant_id for history lookups
CREATE INDEX IF NOT EXISTS idx_inventory_movements_variant_id
  ON inventory_movements (variant_id);

-- Step 3: Backfill — ensure every product variant has an inventory row
-- Uses ON CONFLICT DO NOTHING so existing rows are untouched.
INSERT INTO inventory (id, variant_id, quantity, reserved_quantity, low_stock_threshold, created_at, updated_at)
SELECT
  gen_random_uuid(),
  pv.id,
  0,
  0,
  10,
  now(),
  now()
FROM product_variants pv
WHERE NOT EXISTS (
  SELECT 1 FROM inventory i WHERE i.variant_id = pv.id
)
ON CONFLICT DO NOTHING;
