-- Insert default settings
INSERT INTO settings (key, value, description) VALUES
  ('vat_rate_prescription', '0', 'VAT rate for prescription items (0 for zero-rated)'),
  ('vat_rate_otc', '5', 'VAT rate for over-the-counter items'),
  ('free_shipping_threshold', '40', 'Minimum order amount for free shipping'),
  ('shipping_fee', '4.99', 'Standard shipping fee when below threshold'),
  ('minimum_payment_amount', '0.30', 'Minimum payment amount for Stripe')
ON CONFLICT (key) DO NOTHING;

-- Insert settings permissions
INSERT INTO permissions (resource, action, description) VALUES
  ('settings', 'read', 'View system settings'),
  ('settings', 'update', 'Update system settings')
ON CONFLICT (resource, action) DO NOTHING;

-- Link settings permissions to SuperAdmin and Admin roles
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name IN ('SuperAdmin', 'Admin')
  AND p.resource = 'settings'
ON CONFLICT DO NOTHING;

-- Only SuperAdmin can update settings
DELETE FROM role_permissions rp
USING roles r
JOIN permissions p ON rp.permission_id = p.id
WHERE r.id = rp.role_id
  AND r.name = 'Admin'
  AND p.resource = 'settings'
  AND p.action = 'update';
