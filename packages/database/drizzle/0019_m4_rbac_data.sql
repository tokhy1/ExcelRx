-- M4: RBAC data migration — idempotent insert of new permissions + SuperAdmin full-grant
-- For databases that will NOT be re-seeded, this ensures the new permissions
-- (users:impersonate, and SuperAdmin break-glass clinical review) are present.

-- Insert new permissions idempotently (ON CONFLICT DO NOTHING so existing rows are untouched)
INSERT INTO permissions (id, resource, action, description, created_at)
VALUES
  (gen_random_uuid(), 'users', 'impersonate', 'Impersonate another user for support/debugging (SuperAdmin only)', now()),
  -- Ensure clinical review actions exist for SuperAdmin break-glass grants
  -- (these should already exist from seed but are listed for safety)
  (gen_random_uuid(), 'consultations', 'review',       'Review and assess a consultation', now()),
  (gen_random_uuid(), 'consultations', 'approve',      'Approve a consultation and issue prescription', now()),
  (gen_random_uuid(), 'consultations', 'reject',       'Reject a consultation with clinical reason', now()),
  (gen_random_uuid(), 'consultations', 'request_info', 'Request more information from patient', now()),
  (gen_random_uuid(), 'prescriptions', 'approve',      'Approve prescriptions', now()),
  (gen_random_uuid(), 'prescriptions', 'dispense',     'Mark prescription as dispensed', now()),
  (gen_random_uuid(), 'orders', 'export', 'Export orders to CSV', now())
ON CONFLICT (resource, action) DO NOTHING;

-- Grant users:impersonate to SuperAdmin role
-- (uses a subquery to avoid hardcoded UUIDs — works across any environment)
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, now()
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'SuperAdmin'
  AND p.resource = 'users'
  AND p.action = 'impersonate'
ON CONFLICT DO NOTHING;

-- Grant SuperAdmin break-glass clinical review permissions
-- (allows SuperAdmin to review/approve/reject consultations in emergencies)
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, now()
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'SuperAdmin'
  AND (
    (p.resource = 'consultations' AND p.action IN ('review', 'approve', 'reject', 'request_info'))
    OR (p.resource = 'prescriptions' AND p.action IN ('approve', 'dispense'))
  )
ON CONFLICT DO NOTHING;

-- Grant SuperAdmin orders:export
INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, now()
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'SuperAdmin'
  AND p.resource = 'orders'
  AND p.action = 'export'
ON CONFLICT DO NOTHING;
