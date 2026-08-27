-- Drop the generic CMS tables (pages / blocks / media / versions).
-- Blog tables (blog_posts, blog_categories, blog_tags, blog_post_tags) and
-- seo_metadata are intentionally KEPT.
DROP TABLE IF EXISTS "cms_versions" CASCADE;
DROP TABLE IF EXISTS "cms_blocks" CASCADE;
DROP TABLE IF EXISTS "cms_media" CASCADE;
DROP TABLE IF EXISTS "cms_pages" CASCADE;
