# CMS Redesign — Design Spec

- **Date:** 2026-08-26
- **Status:** Design approved (NOT yet implemented)
- **Source:** `docs/System Bugs.md` §6 "FUTURE FEATURE / REFACTOR WORK"
- **Related:** BUG-16…BUG-20 (Blog work kept), INV-03 (already implemented)

## 1. Objective

Replace the current **generic page-builder** CMS with a **limited, professional CMS** consisting of first-class, typed content sections, while keeping the existing Blog.

This resolves §6 requirements:
- Remove the unnecessary generic page-builder behavior.
- Remove "Menus" (already removed in migration `0012` — no-op).
- Keep Blog.
- Add meaningful sections: **FAQ, About Us, People/Team, How It Works**.
- Ensure Admin → User Web integration and improve UX.

## 2. Decisions (confirmed with user)

1. **Full teardown + all 4 sections.**
2. **Separate typed tables per section** (no opaque jsonb page/block abstraction).
3. **Dedicated web routes** (`/faq`, `/about`, `/team`, `/how-it-works`); **delete the generic `[slug]` catch-all**.

## 3. Current State (baseline)

- **Orphaned Payload app** `apps/cms`: never deployed, not referenced by compose/turbo/workspace tasks, not consumed by web/admin. A second generic builder.
- **Live generic builder**: `cms_pages` + `cmsBlocks` (edited in `apps/admin`, rendered via inline `renderBlock` in `apps/web` `[slug]/page.tsx`). Incomplete (divergent block types between admin and renderer).
- **Blog**: healthy end-to-end (API `/cms/blog/*` + `/admin/blog/*`, admin editors, web pages, feature-flag gated). **Kept as-is.**
- **Menus**: already dropped (migration `0012`); no code remains.
- **Kept infra**: `cmsMedia`, `seoMetadata` tables; `upload.controller.ts` (media pipeline).

## 4. Remove

| Item | Location |
|---|---|
| Orphaned Payload app | `apps/cms/` (entire directory) |
| Generic page tables | `cmsPages`, `cmsBlocks`, `cmsVersions` (DB + schema) |
| Public page routes | `GET /cms/pages`, `GET /cms/pages/:slug` (`CmsController`) |
| Admin page/block routes | `apps/api/src/admin/admin.controller.ts` `cms/pages/*` + `cms/blocks/*`; `AdminService` `listCmsPages/getCmsPage/createCmsPage/updateCmsPage/deleteCmsPage` + block methods |
| Admin page UI | `apps/admin/src/app/(dashboard)/cms/**` |
| Web generic renderer | `apps/web/src/app/[slug]/page.tsx` (catch-all + `renderBlock`), `getCmsPage` in `lib/api.ts` |

## 5. Keep

- Blog: all tables, API, admin UI, web pages, feature-flag gating.
- `cmsMedia`, `seoMetadata` (reused for new sections via `entityType`).
- `upload.controller.ts` (media upload/delete) — used by About hero + Team photos.

## 6. Database (`packages/database/src/schema/cms.ts`)

### 6.1 Drop
- `cmsPages`, `cmsBlocks`, `cmsVersions` (FK cascade handles dependent rows).

### 6.2 Add (typed)

```sql
-- FAQ
faqs:
  id            uuid pk
  category      varchar(100) null          -- optional grouping
  question      text not null
  answer        jsonb not null             -- reuse Blog content shape: string | {html} | {format:"markdown",body}
  order_index   integer not null default 0
  status        varchar(20) not null default 'active'  -- active | archived
  created_at    timestamp default now()
  updated_at    timestamp default now()
  deleted_at    timestamp null

-- About (single editable page; slug fixed 'about')
about_pages:
  id            uuid pk
  slug          varchar(120) not null default 'about' unique
  title         varchar(255) not null
  content       jsonb not null             -- same shape as FAQ answer
  hero_image_id uuid null -> cms_media(id)
  status        varchar(20) not null default 'published'
  updated_at    timestamp default now()
  deleted_at    timestamp null

-- Team members
team_members:
  id            uuid pk
  name          varchar(200) not null
  role          varchar(200) not null
  bio           text null
  photo_id      uuid null -> cms_media(id)
  order_index   integer not null default 0
  status        varchar(20) not null default 'active'
  created_at    timestamp default now()
  updated_at    timestamp default now()
  deleted_at    timestamp null

-- How It Works steps
how_it_works_steps:
  id            uuid pk
  title         varchar(255) not null
  description   text null
  order_index   integer not null default 0
  status        varchar(20) not null default 'active'
  created_at    timestamp default now()
  updated_at    timestamp default now()
  deleted_at    timestamp null
```

- All `status`/`deleted_at` follow existing soft-delete + status conventions in the repo.
- `seoMetadata` reused with `entityType` ∈ `faq | about | team | how_it_works` (single row per section where applicable; FAQ is a list, so SEO attaches to the `/faq` route, not per-row).

### 6.3 Migration
- New file e.g. `packages/database/src/migrations/00XX_cms_redesign.sql`:
  - `DROP TABLE IF EXISTS cms_pages CASCADE;` (cascades `cmsBlocks`, `cmsVersions`).
  - `CREATE TABLE` for the 4 new tables (mirror Drizzle column types exactly).
  - Idempotent (`IF EXISTS`/`IF NOT EXISTS`).
- Must run via the existing `db-migrate` service in Docker (confirm ordering in `docker-compose.dev.yml`). Drizzle schema in `cms.ts` updated to match so `db:generate`/`db:migrate` stay consistent with raw SQL.

## 7. API (`apps/api/src`)

### 7.1 Public read — `CmsController` (`@Public() @Controller("cms")`)
- **Remove:** `GET /cms/pages`, `GET /cms/pages/:slug`.
- **Keep:** `GET /cms/blog/*`.
- **Add:**
  - `GET /cms/faq` → ordered active FAQs (optionally `?category=`).
  - `GET /cms/about` → single About (active), with resolved `heroImage` URL from `cmsMedia`.
  - `GET /cms/team` → ordered active team members, with resolved `photo` URL.
  - `GET /cms/how-it-works` → ordered active steps.
- Responses return typed shapes + `seo` when present.

### 7.2 `CmsService`
- Remove `getPageBySlug`, `getPublishedPages`.
- Add `getFaq`, `getAbout`, `getTeam`, `getHowItWorks` (resolve `cmsMedia` URLs via existing media helper).

### 7.3 Admin CRUD — `AdminController` + `AdminService` (`@Roles("SuperAdmin","Admin")`)
- Remove `/admin/cms/pages/*` + `/admin/cms/blocks/*` and their service methods.
- **Add:**
  - FAQ: `GET/POST /admin/faq`, `GET/PATCH/DELETE /admin/faq/:id`
  - About: `GET /admin/about`, `PATCH /admin/about` (single)
  - Team: `GET/POST /admin/team`, `GET/PATCH/DELETE /admin/team/:id`
  - How It Works: `GET/POST /admin/how-it-works`, `GET/PATCH/DELETE /admin/how-it-works/:id`
- Keep Blog + media (`upload.controller.ts`) intact.

### 7.4 DTOs — `apps/api/src/admin/dto/admin.dto.ts`
- Add `CreateFaqSchema`/`UpdateFaqSchema` (question, answer jsonb, category?, orderIndex?, status?).
- Add `AboutSchema` (title, content jsonb, heroImageId?). Reuse the content JSON shape validated by the existing Blog content pattern (string | `{html}` | `{format:"markdown",body}`).
- Add `CreateTeamMemberSchema`/`UpdateTeamMemberSchema` (name, role, bio?, photoId?, orderIndex?, status?).
- Add `CreateHowItWorksStepSchema`/`UpdateHowItWorksStepSchema` (title, description?, orderIndex?, status?).
- Validate with Zod + `ZodValidationPipe` (existing pattern).

## 8. Admin UI (`apps/admin`)

- **Delete** `apps/admin/src/app/(dashboard)/cms/**`.
- **Sidebar** (`admin-sidebar.tsx`): replace "CMS Pages" with **FAQ**, **About**, **Team**, **How It Works** under "Content" (keep "Blog Posts").
- **Add editors** (reuse `MarkdownEditor`, media upload, `confirm-dialog`, `pagination`):
  - `cms/faq/page.tsx` — list + create/edit form (question, answer via MarkdownEditor, category, order).
  - `cms/about/page.tsx` — single editor (title, content via MarkdownEditor, hero image via media picker).
  - `cms/team/page.tsx` — list + member form (name, role, bio, photo upload).
  - `cms/how-it-works/page.tsx` — list + step form (title, description, order).
- All call the new `/admin/*` endpoints.

## 9. Web (`apps/web`)

- **Delete** `app/[slug]/page.tsx` (catch-all + `renderBlock`).
- **Add** server-component routes:
  - `app/faq/page.tsx` — `getFaq()`; render Q&A (accordion/list); `generateMetadata` from `seoMetadata` (`entityType:"faq"`).
  - `app/about/page.tsx` — `getAbout()`; render `content` via the existing `renderPostContent` helper (string | `{html}` | markdown) used by Blog; hero image from `cmsMedia`.
  - `app/team/page.tsx` — `getTeam()`; render member cards (photo, name, role, bio).
  - `app/how-it-works/page.tsx` — `getHowItWorks()`; render ordered steps.
- **`lib/api.ts`**: replace `getCmsPage(slug)` with `getFaq()`, `getAbout()`, `getTeam()`, `getHowItWorks()` (server-side fetch to `/cms/...`).
- **Navigation**: update `components/header.tsx`, `footer.tsx`, `auth-buttons.tsx` to link `/faq`, `/about`, `/team`, `/how-it-works` (now real routes).
- **Homepage**: replace the hardcoded `faqs` array in `home-page.tsx` with data from `getFaq()` (optional but recommended for consistency; keeps homepage "Common Questions" CMS-driven).

## 10. Verification

- **Static:** `pnpm --filter @excelrx/api typecheck`, `pnpm --filter @excelrx/web typecheck`, `pnpm --filter @excelrx/admin typecheck`; lint all three.
- **Unit/integration (API):** add/extend `cms.service.spec.ts` and admin specs covering:
  - public read returns 200 with correct typed data; inactive/archived rows excluded.
  - admin CRUD create/update/delete per section; validation rejects malformed input (400).
  - not-found handling for `:id` routes.
  - old `GET /cms/pages` and `/admin/cms/pages` now 404.
- **Runtime (Docker):**
  - Apply migration via `db-migrate`; confirm new tables exist, old tables gone.
  - Via admin API: create FAQ/About/Team/How-It-Works entries.
  - `curl` public endpoints → 200 with correct data.
  - Web routes render (HTML check or `agent-browser`); nav links resolve.
  - **Regression:** Blog list/detail still work; feature-flag Blog gate still functions.

## 11. Risks / Concerns

- **Migration ordering:** must be picked up by `db-migrate` in the running stack; verify the new SQL file is in the migrate volume/path.
- **`apps/cms` cross-imports:** explore confirmed none; deletion is safe.
- **`seoMetadata` reuse:** ensure `entityType` values don't collide with existing `cms_page`/`blog_post` rows (old `cms_page` rows are dropped, so safe).
- **Media URLs:** new sections resolve images through the same `cmsMedia` pipeline as Blog — no new storage code.

## 12. Out of Scope

- Menus (already removed).
- New Blog features (Blog left intact).
- Rich page-layout builder / generic blocks (explicitly removed).
- CMS authoring workflow, drafts/publishing beyond the simple `status` field, versioning (dropped with `cmsVersions`).
- Auth changes.

## 13. Implementation Order (for the later implementation pass)

1. DB schema + migration (drop old, add 4 tables).
2. API DTOs + `CmsService` readers + `CmsController` public routes.
3. API admin CRUD (`AdminController` + `AdminService`) + remove old page/block methods.
4. Admin UI (delete old, add 4 editors, sidebar).
5. Web (delete catch-all, add 4 routes, `lib/api.ts`, nav, homepage FAQ).
6. Delete `apps/cms`.
7. Verify (typecheck/lint/tests/runtime) + regression.
