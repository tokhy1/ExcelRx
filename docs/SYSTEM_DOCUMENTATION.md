# ExcelRx System Documentation

## Table of Contents
1. [Roles & Permissions](#roles--permissions)
2. [Questionnaire System](#questionnaire-system)
3. [CMS System](#cms-system)
4. [Review System](#review-system)
5. [Issues & Recommendations](#issues--recommendations)

---

## Roles & Permissions

### Defined Roles (6 Total)

| Role | Admin Panel Access | Primary Function |
|------|-------------------|------------------|
| **SuperAdmin** | ✅ Full access | System configuration, feature flags, user management |
| **Admin** | ✅ Full access | Manage users, orders, products, CMS, refunds |
| **Doctor** | ✅ Limited access | Review/approve consultations, view medical data |
| **Pharmacist** | ✅ Limited access | Dispense prescriptions, manage inventory |
| **Support** | ❌ API only | Handle support tickets (no admin panel access) |
| **User** | ❌ No access | Self-service only (own orders, profile) |

### API-Level Permission Enforcement

**A. Role-Based (`@Roles()` decorator) - Most common**
```typescript
@Roles("SuperAdmin", "Admin")
@Get("users")
listUsers() { ... }
```

**B. Granular Permissions (`@Permissions()` decorator) - Underutilized**
```typescript
@Permissions("settings.update")
@Patch("settings/:key")
updateSetting() { ... }
```

**Deny-by-default model:** If an endpoint has NO `@Roles()` or `@Permissions()` decorator, access is DENIED.

### UI-Level Enforcement

```typescript
// Admin dashboard layout
const ADMIN_ROLES = ["SuperAdmin", "Admin", "Doctor", "Pharmacist"];

<AuthGuard requiredRoles={ADMIN_ROLES}>
  {children}
</AuthGuard>
```

### Access Matrix

| Action | SuperAdmin | Admin | Doctor | Pharmacist | Support |
|--------|:----------:|:-----:|:------:|:----------:|:-------:|
| Manage users | ✅ | ✅ | ❌ | ❌ | ❌ |
| Impersonate users | ✅ | ❌ | ❌ | ❌ | ❌ |
| Manage feature flags | ✅ | ❌ | ❌ | ❌ | ❌ |
| Update system settings | ✅ | ❌ | ❌ | ❌ | ❌ |
| Manage products | ✅ | ✅ | ❌ | ❌ | ❌ |
| Manage inventory | ✅ | ✅ | ❌ | ✅ | ❌ |
| Review consultations | ✅ | ✅ | ✅ | ❌ | ❌ |
| Approve prescriptions | ✅ | ✅ | ✅ | ❌ | ❌ |
| Dispense prescriptions | ✅ | ✅ | ❌ | ✅ | ❌ |
| Issue full refunds | ✅ | ✅ | ❌ | ❌ | ❌ |
| Issue partial refunds | ✅ | ✅ | ❌ | ❌ | ✅ |
| Manage CMS/blog | ✅ | ✅ | ❌ | ❌ | ❌ |
| View audit logs | ✅ | ✅ | ❌ | ❌ | ❌ |
| Access support tickets | ✅ | ✅ | ❌ | ❌ | ✅ |

### Current Issues

1. **Support Role Blocked from Admin Panel**
   - Support staff can access tickets via API but cannot access admin UI
   - **Fix needed:** Add "Support" to `ADMIN_ROLES` array

2. **Doctors/Pharmacists See Empty Dashboard**
   - They have admin panel access but dashboard stats endpoint only allows SuperAdmin/Admin
   - **Result:** They see blank dashboard with navigation they can't use

3. **No UI-Level Role Filtering**
   - Sidebar shows ALL menu items to ALL roles
   - Doctors click "Products" → get 403 error
   - **Fix needed:** Conditional rendering based on role

4. **Granular Permissions System Unused**
   - Permission matrix exists in database
   - But only 2 endpoints use `@Permissions()` decorator
   - Most endpoints use `@Roles()` instead
   - **Result:** Permission system is decorative, not functional

---

## Questionnaire System

### Database Schema

#### `questionnaireTemplates` table
- Links to `treatments` table
- Versioned system (each treatment can have multiple versions)
- Only the latest active version is presented to patients

#### `questionnaireQuestions` table
- Questions within a template
- Supports multiple types: `single_choice | multiple_choice | text | boolean | number_range`
- `flagRules` field for auto-reject/refer logic
- Example: `[{ "operator": "equals", "value": "pregnant", "action": "refer" }]`

#### `questionnaireResponses` table
- Patient answers linked to specific consultation
- One row per question per consultation
- `isFlagged` set server-side by flag-rules evaluator

#### `questionnaireAnswerAudit` table
- Append-only audit trail for questionnaire answers
- Records all changes: initial submit, revision during draft, revision after doctor rejection
- Actions: `INITIAL_SUBMIT | REVISION_DURING_DRAFT | REVISION_AFTER_REJECTION`

### API Endpoints

#### Admin Endpoints
- `GET /admin/questionnaires` - List questionnaire templates
- `POST /admin/questionnaires` - Create new questionnaire template
- `PATCH /admin/questionnaires/:id` - Update questionnaire template
- `DELETE /admin/questionnaires/:id` - Delete questionnaire template
- `POST /admin/questionnaires/:templateId/questions` - Add question to template
- `PATCH /admin/questions/:id` - Update question
- `DELETE /admin/questions/:id` - Delete question

#### User-Facing Endpoints
- `GET /questionnaires` - Get available questionnaires for user
- `POST /questionnaires/:id/submit` - Submit questionnaire responses (handled in consultation flow)

### User Flow
1. User selects treatment → system loads active questionnaire template
2. User completes questions → answers stored in `questionnaireResponses`
3. Flag rules evaluated → flagged answers marked in `isFlagged` field
4. Doctor reviews consultation and responses → approves/rejects
5. If rejected → user can revise answers
6. If approved → order can be placed

### Current Issues
None identified in current implementation.

---

## CMS System

### Database Schema

#### `cmsPages` table
- Title, slug, content (JSONB), status (draft/published)
- Soft delete with `deletedAt` field

#### `cmsBlocks` table
- Page sections with different content types
- `type` field defines block type (text, image, gallery, etc.)
- `data` field stores block-specific content as JSONB
- `orderIndex` for ordering within page

#### `cmsMenus` table
- Menu collections identified by `identifier` (e.g., "main-nav", "footer-links")
- Contains `name` for admin UI

#### `cmsMenuItems` table
- Individual menu items within menus
- Supports hierarchical structure with `parentId`
- Links to URLs

#### `cmsMedia` table
- Media file storage with filename, URL, metadata
- Size tracking and alt text for accessibility

#### `cmsVersions` table
- Version history for pages
- Tracks content changes over time
- Linked to users who published versions

#### `blogPosts` table
- Blog post content with categories, tags
- Status field (draft/published)
- Author and publication tracking

#### `seoMetadata` table
- SEO metadata for all entities (pages, blog posts, products)
- Title, description, canonical URL, Open Graph image

### API Endpoints

#### Admin CMS Endpoints
- `GET /admin/cms/pages` - List CMS pages
- `POST /admin/cms/pages` - Create CMS page
- `GET /admin/cms/pages/:id` - Get specific page
- `PATCH /admin/cms/pages/:id` - Update page
- `DELETE /admin/cms/pages/:id` - Delete page
- `POST /admin/cms/pages/:id/blocks` - Add block to page
- `PATCH /admin/cms/blocks/:id` - Update block
- `DELETE /admin/cms/blocks/:id` - Delete block
- `GET /admin/cms/menus` - List menus
- `POST /admin/cms/menus` - Create menu
- `PATCH /admin/cms/menus/:id` - Update menu
- `DELETE /admin/cms/menus/:id` - Delete menu
- `POST /admin/cms/menus/:id/items` - Add menu item
- `PATCH /admin/cms/menus/items/:id` - Update menu item
- `DELETE /admin/cms/menus/items/:id` - Delete menu item

#### Public Endpoints
- `/:slug` - Dynamic page routing based on CMS pages
- `GET /blog` - List published blog posts
- `GET /blog/:slug` - Specific blog post
- `GET /blog/categories` - List blog categories

### User Flow
1. Admin creates/modifies CMS pages in admin panel
2. Pages published with status = "published"
3. Public visitors access pages at `/:slug` URL
4. Admin creates blog posts with categories and tags
5. Published blog posts appear on `/blog` and `/blog/:slug`

### Current Issues
- No version comparison UI in admin panel
- No scheduled publishing feature
- No content preview before publishing

---

## Review System

### Database Schema

#### `reviews` table
- Links to `users` and `products` tables
- Rating (1-5), title, body, verification status
- Status field: `pending | approved | rejected`
- Created/updated timestamps

### API Endpoints

#### User-Facing Endpoints
- `POST /catalog/products/:id/reviews` - Submit review (auth required)
- `GET /catalog/products/:id/reviews` - Get approved reviews for product (public)

#### Admin Endpoints
- `GET /admin/reviews` - List reviews by status (pending/approved/rejected)
- `PATCH /admin/reviews/:id` - Update review status (legacy - use specific endpoint)
- `PATCH /admin/reviews/:id/status` - Update review status (recommended)

### User Flow
1. Authenticated user submits review for purchased product
2. Review status set to `pending`
3. Admin reviews and approves/rejects
4. Approved reviews appear on product page
5. Average rating calculated and displayed

### Current Issues
- Only one moderation endpoint works (`/admin/reviews/:id/status`)
- Legacy endpoint (`/admin/reviews/:id`) may not work as intended
- No bulk moderation tools
- No review analytics or insights

---

## Issues & Recommendations

### Critical Issues

1. **Support Role Access** - Support agents need admin panel access to manage tickets effectively
2. **Dashboard UX Issues** - Role-specific dashboards needed for non-admin roles
3. **UI Filtering** - Hide menu items that users cannot access
4. **Permission System** - Utilize granular permissions instead of role-based access

### Medium Issues

1. **CMS Version Control** - Add version comparison and scheduled publishing
2. **Review Moderation** - Fix legacy endpoint, add bulk tools
3. **Audit Trail** - Improve audit logging for all user actions
4. **Performance** - Optimize API endpoints with proper indexing

### Improvements to Implement

#### Roles & Permissions
- Add Support role to admin panel access
- Create role-based sidebar component
- Implement granular permissions system
- Add role constants to shared package
- Create `<RoleGuard>` UI component

#### Questionnaire System
- Add questionnaire templates validation
- Improve flag rule editor UI
- Add questionnaire analytics

#### CMS System
- Add page version comparison UI
- Implement scheduled publishing
- Add content preview functionality
- Create bulk media upload tools

#### Review System
- Fix legacy moderation endpoint
- Add bulk moderation functionality
- Implement review analytics dashboard
- Add automated spam detection

### Files to Modify

#### Roles & Permissions Enhancements
- `apps/admin/src/app/(dashboard)/layout.tsx` - Add Support role
- `apps/admin/src/components/sidebar.tsx` - Add role-based filtering
- `apps/api/src/common/guards/permissions.guard.ts` - Enhance permission system
- `apps/api/src/common/decorators/permissions.decorator.ts` - Add new permission decorators
- Create shared constants file for role definitions

#### CMS Enhancements
- `apps/admin/src/app/(dashboard)/cms/pages/page.tsx` - Add version comparison
- `apps/api/src/cms/cms.service.ts` - Add scheduled publishing logic
- `apps/api/src/cms/cms.controller.ts` - Add new API endpoints

#### Review Enhancements
- `apps/api/src/admin/admin.service.ts` - Fix review moderation endpoints
- `apps/admin/src/app/(dashboard)/reviews/page.tsx` - Add bulk moderation UI
- `packages/database/src/schema/reviews.ts` - Add indexes for performance

#### Common Components
- `packages/utils/src/constants/roles.constants.ts` - Add role constants
- `apps/admin/src/components/role-guard.tsx` - Create role guard component
- `apps/api/src/common/guards/permissions.guard.ts` - Enhance permission checking

This comprehensive document outlines all aspects of the ExcelRx system and provides clear recommendations for improvements across all major subsystems.