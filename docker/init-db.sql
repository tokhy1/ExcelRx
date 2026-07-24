-- Auto-created extensions and initial setup for ExcelRx
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Application user for Drizzle migrations (with limited privileges for safety)
-- Uncomment after initial migration setup is complete:
-- DO $$
-- BEGIN
--   IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = 'excelrx_app') THEN
--     CREATE ROLE excelrx_app WITH LOGIN PASSWORD 'excelrx_app' VALID UNTIL 'infinity';
--   END IF;
-- END
-- $$;
-- GRANT CONNECT ON DATABASE excelrx TO excelrx_app;
-- GRANT USAGE ON SCHEMA public TO excelrx_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO excelrx_app;
-- GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO excelrx_app;
-- ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO excelrx_app;