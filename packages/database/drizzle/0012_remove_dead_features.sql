-- Phase 3 cleanup: remove dead Coupons, Reviews, and Menus features
DROP TABLE IF EXISTS "coupons" CASCADE;
DROP TABLE IF EXISTS "coupon_usage" CASCADE;
DROP TABLE IF EXISTS "cms_menus" CASCADE;
DROP TABLE IF EXISTS "cms_menu_items" CASCADE;
DROP TABLE IF EXISTS "reviews" CASCADE;
ALTER TABLE "orders" DROP COLUMN IF EXISTS "coupon_code";
