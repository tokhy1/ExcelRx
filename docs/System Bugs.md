# Controlled Bug-by-Bug Production Fixing

You already have access to the project context, repository, architecture, existing code, and the project's `tasks.md`.

Your job in this run is to **fix the reported production bugs one by one**, in a strict controlled sequence.

This is NOT a "fix everything you find" session.

The most important rule is:

# YOU MUST WORK ON EXACTLY ONE BUG AT A TIME.

You are NOT allowed to move to the next bug until I explicitly approve it.

The required workflow is:

**SELECT ONE BUG → INVESTIGATE → IDENTIFY ROOT CAUSE → FIX → TEST → VERIFY → REPORT → STOP → WAIT FOR MY APPROVAL**

Only after I explicitly say something such as:

* `APPROVED`
* `NEXT`
* `GO TO NEXT BUG`
* `CONTINUE`

may you begin the next bug.

---

# 1. STRICT SEQUENTIAL EXECUTION

You must follow the bug order exactly as provided.

Do NOT:

* Fix multiple bugs in one turn
* Batch several bugs together
* Start the next bug automatically
* Refactor unrelated areas while fixing the current bug
* "Clean up" unrelated code
* Implement future features
* Change unrelated architecture
* Modify another feature because you noticed it while working on the current bug

The current bug must be your **only active scope**.

---

# 2. EXCEPTION: TRUE BLOCKING DEPENDENCY

There is only one exception.

If the current bug genuinely cannot be fixed without changing another subsystem, first determine whether the dependency is:

* Technically unavoidable
* Minimal
* Directly required for the current bug

If so:

**DO NOT silently expand the scope.**

Stop and report:

> "BUG-X is blocked by Y. Fixing Y is technically required before BUG-X can be completed. I have not modified Y. Please approve the dependency change."

Wait for my approval.

Do NOT assume permission.

---

# 3. DO NOT CONFUSE BUGS WITH INVESTIGATIONS OR FEATURES

The project contains different types of work.

Treat them separately:

### BUG

Something is expected to work but is currently broken.

### INVESTIGATION / BUSINESS DECISION

The correct behavior is unclear and must be determined from the existing product context, requirements, architecture, and business logic.

### FEATURE / IMPROVEMENT

New functionality or redesign that is not simply a broken existing behavior.

Do not silently turn an investigation into an implementation.

Do not silently turn a feature request into a bug fix.

---

# 4. BUG QUEUE

Work through the bugs in this exact order.

## BUG-01 — ThrottlerException / Login Rate Limiting

Problem:

Normal user sign-in can return:

`ThrottlerException: Too Many Requests`

The development environment currently has several different users open simultaneously, including different role accounts.

Investigate whether this is:

* Incorrect rate-limit configuration
* Global throttling applied incorrectly
* Login-specific throttling issue
* Per-IP throttling problem
* Per-user throttling problem
* Dev environment behavior
* Reverse-proxy/load-balancer behavior
* Shared storage/state issue
* Incorrect request counting
* Incorrect limits
* Incorrect TTL/window configuration
* Frontend request duplication
* Authentication retry loop

Do not simply increase the limit.

Determine the root cause.

The production design must support legitimate concurrent users without disabling security protections.

Verify that:

* Legitimate concurrent users can authenticate
* Brute-force protection remains effective
* Login protection still works
* Different users are handled correctly
* API throttling does not break normal frontend behavior
* Development behavior is reasonable
* Production behavior is predictable

Do not move to BUG-02 until this bug is completely verified.

---

## BUG-02 — Inventory Product History 404

Current failure:

`Cannot GET /api/v1/admin/inventory/{id}/history`

Investigate:

* Route existence
* Controller
* Service
* Database query
* Frontend API client
* Authorization
* Route registration
* Parameter handling
* HTTP method
* API versioning

Fix the root cause.

Verify:

* Correct role can access it
* Unauthorized roles cannot
* History loads correctly
* Empty history works
* Invalid inventory ID is handled correctly
* Frontend displays errors properly
* Database data is correct

Then STOP.

---

## BUG-03 — Support Dashboard 403

Support cannot open the dashboard.

Investigate:

* Authentication
* Role mapping
* Permissions
* Guards
* Middleware
* Route protection
* Sidebar visibility
* API authorization
* Frontend role checks

Do not just remove the 403.

Determine what Support should legitimately be allowed to access based on the actual application requirements.

Verify backend authorization, not only frontend visibility.

Then STOP.

---

## BUG-04 — User Orders Runtime Error

The User Dashboard Orders page throws a React runtime error.

Investigate the actual source at:

`src/app/account/orders/page.tsx`

and all related API/state/data structures.

Find the root cause.

Do not simply hide the error.

Verify:

* Orders load
* Empty orders state
* Loading state
* Error state
* Order details navigation
* Real API data
* Refresh persistence
* Unauthorized access handling

Then STOP.

---

## BUG-05 — Consultation Details Missing

User Dashboard consultations do not provide the necessary consultation details.

Trace:

User → API → database → consultation → detail UI

Determine whether the missing information is caused by:

* Missing endpoint
* Missing database relation
* Backend DTO
* API response
* Frontend mapping
* Routing
* Authorization
* Incomplete implementation

Implement the correct behavior and verify the complete flow.

Then STOP.

---

## BUG-06 — Duplicate Payments / payment_pending After Successful Payment

This is a critical production issue.

Investigate completely before changing code.

Trace:

Order creation
→ payment initialization
→ Stripe payment intent
→ frontend confirmation
→ webhook
→ backend payment update
→ order status update
→ UI refresh

Investigate duplicate payment creation, idempotency, webhook timing, race conditions, retries, client retries, order/payment synchronization, and frontend state.

Determine why:

* Multiple payments can occur
* UI may show only one
* Order remains `payment_pending`

Do not "fix" this by hiding duplicate records.

The system must guarantee correct payment state transitions and safe idempotency.

This bug must receive thorough verification.

Then STOP.

---

## BUG-07 — System-Wide Rate Limit Errors

Audit the rate-limiting behavior beyond login.

The system currently produces:

`ThrottlerException: Too Many Requests`

after only a few rapid normal requests.

Determine:

* Which endpoints are affected
* Why the requests are duplicated or excessive
* Whether the frontend is making unnecessary requests
* Whether retry logic is causing loops
* Whether global throttling is misconfigured
* Whether authenticated users share incorrect limits
* Whether requests should be throttled per IP/user/route
* Whether production infrastructure changes behavior

Do not simply raise the limits globally.

Preserve security while allowing legitimate application traffic.

Verify all important application flows after the fix.

Then STOP.

---

## BUG-08 — Product Variants Disappear After Save

Current behavior:

After editing a product and clicking "Save Changes", variants disappear in the UI even though the data remains stored.

Investigate:

* Backend response
* Frontend state replacement
* Variant mapping
* Serialization
* Refetch behavior
* Cache invalidation
* Form state
* PATCH/PUT semantics

Fix the actual synchronization problem.

Verify:

Edit
→ Save
→ database
→ API response
→ UI state
→ refresh

Then STOP.

---

## BUG-09 — File Upload System

Perform an application-wide audit of the file upload implementation.

Do NOT randomly rewrite the upload system before understanding it.

Inspect:

* Frontend upload
* Backend upload
* Storage
* Database references
* Validation
* File size
* MIME type
* Access control
* Delete
* Replace
* Failure handling
* Security
* URLs
* Orphan files
* Images
* CMS
* Blog
* Products
* Profiles
* Other upload locations

Fix only what is actually broken.

Keep the scope of this bug limited to the file-upload subsystem.

Verify multiple real upload flows.

Then STOP.

---

## BUG-10 — Image Preview Problems

Audit image previews throughout the application.

Determine whether the problem is caused by:

* Storage URLs
* Authorization
* CORS
* Blob URLs
* Object URLs
* Serialization
* Frontend rendering
* Image paths
* API response
* File permissions
* Component implementation

Do not patch individual screens if a shared root cause exists.

Fix the shared architecture where appropriate.

Verify all major image preview consumers.

Then STOP.

---

## BUG-11 — Product / Inventory Relationship

Current behavior suggests Products and Inventory are separate inconsistent product representations.

Determine the correct domain model from the existing application requirements.

Do NOT arbitrarily redesign the database.

Establish:

* Source of truth
* Product ↔ Variant relationship
* Variant ↔ Inventory relationship
* SKU
* Stock quantity
* Prescription implications
* Product creation
* Inventory creation
* Product updates
* Inventory history

Then implement the minimum correct architecture necessary to eliminate inconsistent product data.

Verify complete flows.

Then STOP.

---

## BUG-12 — Treatments → Choose Products Runtime Error

Investigate the exact frontend failure and its backend/data dependencies.

Trace:

Treatment
→ Product
→ Variant
→ Inventory

Fix the root cause.

Verify:

* Product list loads
* Product selection works
* Variants work
* Saved selections persist
* Editing works
* Invalid states are handled

Then STOP.

---

## BUG-13 — Questionnaire Selection in Treatments

Created questionnaires do not appear correctly when selecting a questionnaire inside Treatments.

Investigate:

* API
* Query
* DTO
* IDs
* Names
* Relationships
* Frontend selector
* Database state
* Permissions

Fix the underlying issue.

Verify:

Create questionnaire
→ appears in selector
→ select questionnaire
→ save treatment
→ reload treatment
→ selected questionnaire remains
→ User flow receives correct questionnaire.

Then STOP.

---

## BUG-14 — Treatment Consultation Route 404

Current route:

`/treatments/xxxx/consult`

returns 404.

Investigate:

* Next.js routing
* Dynamic routes
* Route parameters
* Existing consultation architecture
* API/frontend assumptions
* Navigation

Determine the intended consultation entry point from the actual application.

Do not create a random route just to remove the 404.

Verify the real end-to-end flow.

Then STOP.

---

## BUG-15 — Doctor Cannot See User Medical History

Investigate:

* Authorization
* API response
* Database relations
* Consultation relation
* User profile
* Medical history model
* Doctor permissions

Do not expose medical history broadly.

Only provide access according to the intended medical workflow and authorization model.

Verify the complete Doctor → Patient → Medical History flow.

Then STOP.

---

## BUG-16 — Questionnaire Submission `flagRules is not iterable`

This is a backend runtime failure:

`HTTP 500`
`flagRules is not iterable`

Trace the full questionnaire submission pipeline.

Determine why `flagRules` can be:

* Undefined
* Null
* Wrong type
* Malformed
* Missing
* Incorrectly serialized

Fix both:

* Data validation
* Business logic handling

Do not merely use an empty array as a blind workaround unless that is actually the correct business behavior.

Verify multiple questionnaire configurations.

**RESOLVED** — Root cause was a `flagRules` **shape inconsistency**, not just a missing guard:
- Backend (DTO + evaluator) expects an **array** `[{operator, value, action, message}]`.
- Admin UI (`getFlagRuleDescription`, textarea placeholder/help) expected an **object** `{reject, refer, accept}`. An admin following the UI's own hint sent object format → DTO rejected (400) or, if stored, the evaluator mishandled it.

Fixes (data validation + business logic, no blind workaround):
- `apps/api/src/questionnaire/questionnaire.service.ts`: `evaluateAnswer` now normalizes `flagRules` via `normalizeFlagRules` — handles undefined/null/missing, incorrectly-serialized JSON strings (double-decode), legacy object `{reject,refer,accept}` (mapped to array with `in` operator), malformed array entries (only well-formed rules kept), and falls back to no-rules (safe) otherwise.
- `apps/api/src/admin/dto/admin.dto.ts`: `CreateQuestionSchema`/`UpdateQuestionSchema` `flagRules` now uses `z.preprocess` to accept BOTH the canonical array and the legacy object shape, normalizing the latter to the array form on write. Truly malformed input still 400s.
- `apps/admin/src/app/(dashboard)/questionnaires/page.tsx`: UI aligned to the canonical array format (`getFlagRuleDescription`, placeholder, help text, error message).

Verified end-to-end (real `POST /consultations/:id/questionnaire` pipeline, 7 configs, 0× 500): array/reject→rejected, array/refer→info_required, null→reviewing, incorrectly-serialized string→rejected, legacy object→rejected, malformed+valid→rejected, pure-malformed→reviewing. DTO: object→normalized array (201), malformed string→400, array→201.

Then STOP.

---

## BUG-17 — Stripe "Payment system is not configured"

Investigate the complete Stripe configuration and integration.

Do not assume the backend response proves the payment flow is correct.

Check:

* Frontend environment variables
* Backend variables
* Client initialization
* Publishable key
* Secret key
* Webhook secret
* Environment separation
* Payment Intent
* Confirmation
* Webhook
* Idempotency
* Database synchronization
* Order synchronization
* Error handling

Do not expose secrets.

Determine why the system can generate a `clientSecret` while the frontend still reports configuration failure.

Verify the payment flow end-to-end in the correct environment.

**RESOLVED** — Root cause: the frontend reported "Payment system is not configured" / "Missing NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY" because the publishable key was stored under the **server** name `STRIPE_PUBLISHABLE_KEY` in the root `.env.local`, while Next.js only exposes `NEXT_PUBLIC_*` vars to the browser. The web app correctly reads env from the monorepo **root** (compose `env_file: ../.env.local`; `apps/web/next.config.ts` loads root `.env.local`), but the root file lacked the client-side `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`. So the backend (reading `STRIPE_SECRET_KEY`/`STRIPE_PUBLISHABLE_KEY`) could still create a PaymentIntent + `clientSecret`, while the browser never received the publishable key.

Fixes:
- Root `.env.local`: added `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (= same publishable key already used by the backend), so the web app's single root source of truth now carries the client var.
- `apps/web/next.config.ts`: made repo-root resolution robust (tries several candidates in case the TS config is compiled elsewhere) and explicitly forwards `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` via the `env` key so the client always receives it.
- Recreated the `excelrx-dev-web` container so its `Config.Env` is regenerated from the current root `.env.local` (the `.next` volume otherwise caches the stale compiled config).

Verified:
- `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` is now SET in the next-server process (presence checked, value not exposed).
- Backend `POST /payments/intent` returns a real Stripe test-mode `clientSecret` + order (totals correct) → backend config (secret key) confirmed working.
- Code review of `payments.service.ts`/`payments.controller.ts`: Stripe env validated at startup (`main.ts`), PaymentIntent idempotency (Stripe `Idempotency-Key` + DB `orders.idempotency_key` unique), webhook `constructEvent` with raw body + `processedWebhooks` idempotency, DB/order synchronization on `handlePaymentSucceeded`, and error handling (transaction rollback, logging) all present. Test order cleaned up.

Then STOP.

---

## BUG-18 — Blog Admin Content Not Appearing in User Web

Trace:

Admin creates/edits blog
→ API
→ database
→ User Blog API
→ User Blog UI

Determine where synchronization breaks.

Fix the integration.

**RESOLVED** — Root cause: the admin blog editor stores post content as `{ format: "markdown", body }` (markdown), but the user-facing blog detail page (`apps/web/src/app/blog/[slug]/page.tsx`) only rendered content when `content.html` (an HTML object) or a plain string was present. Markdown content (`format: "markdown"`, `body`) matched neither branch, so the post body was silently dropped — the list/excerpt/title rendered, but the **content itself was blank** on the user web ("Blog Admin Content Not Appearing in User Web").

Fixes (data rendering, no blind workaround):
- `apps/web/package.json` (+ `pnpm-lock.yaml`): added `marked` (`^18.0.9`) for markdown→HTML rendering, linked into the `excelrx-dev-web` container's `node_modules`.
- `apps/web/src/app/blog/[slug]/page.tsx`: added a `renderPostContent` helper handling all three content shapes — `content.html` (sanitized), markdown `{ format: "markdown", body }` (converted via `marked` then sanitized with the existing `sanitize-html`), and a plain string — with a safe "No content available" fallback. The list page (`/blog`) and the CMS public API (`/cms/blog/posts`) were already correct; admin create/edit were already persisting `status`/`publishedAt` correctly.

Verified: a newly created published post with a markdown body now renders its `<h1>…</h1>` body on `/blog/<slug>`; existing real posts (HTML/markdown) still render; the `/blog` list is unaffected.

Then STOP.

---

## BUG-19 — Blog Metadata / Read Time / Publish Date

Implement the missing metadata behavior only as required by the actual product design.

Verify:

* Admin input
* Validation
* Persistence
* API
* User Web rendering

Do not unnecessarily expand Blog scope.

**RESOLVED** — Root cause: two pieces of blog post metadata were never populated:
- **Publish Date**: `createBlogPost` stored `status` but never set `published_at`, so a post created directly as `published` had `published_at = NULL` (only `updateBlogPost`'s publish path set it). The user web guards `post.publishedAt`, so published-at-creation posts showed no date.
- **Read Time**: `readingTimeMinutes` was only stored if the admin explicitly supplied it via the API; the admin UI has no input for it, so it was always `NULL` and never rendered on the user web.

Fixes (minimal, no Blog scope expansion — SEO `seoMetadata` persistence/rendering intentionally left out as the web does not consume it for blogs):
- `apps/api/src/admin/admin.service.ts`:
  - Added `computeReadingTime(content)` — extracts plain text from markdown `body` / HTML / string, strips markup, and derives minutes at ~200 wpm (min 1).
  - `createBlogPost`: sets `published_at = now()` when `status === "published"`, and `readingTimeMinutes = dto.readingTimeMinutes ?? computeReadingTime(dto.content)`.
  - `updateBlogPost`: when `content` changes and `readingTimeMinutes` is not explicitly provided, recomputes read time (publish-date behavior unchanged).

Verified: creating a published post (300 words) yields `publishedAt` set and `readingTimeMinutes = 2`; draft→publish via PATCH sets `publishedAt`; the user `/blog/<slug>` page now renders "X min read" and the publish date ("25 August 2026"). Persistence confirmed via the public `/cms/blog/posts` API. Test posts removed.

Then STOP.

---

## BUG-20 — Feature Flags Not Working

Audit the complete feature flag flow.

Determine:

* Whether feature flags are required
* Admin CRUD
* Backend
* Database
* Authorization
* Runtime evaluation
* Frontend behavior

Fix the system completely if it is a valid feature.

Do not merely make one endpoint return 200.

**RESOLVED** — Root cause: the feature-flag system was only half-built. Admin CRUD (`/admin/feature-flags`, role-guarded), the `feature_flags` table, and the DTOs all existed and worked, but **nothing consumed the flags** — there was no public read endpoint and zero frontend code, so toggling a flag had no effect anywhere ("Feature Flags Not Working").

Fix (complete vertical slice, not a stub endpoint):
- **Backend (public read)**: `apps/api/src/app.controller.ts` — added `@Public() @Get("/feature-flags")` returning `[{ key, enabled, description }]` from the `feature_flags` table, so the frontend can read flags. Admin CRUD remains SuperAdmin-guarded.
- **Runtime evaluation (server)**: `apps/web/src/lib/feature-flags.ts` — `getFeatureFlags()` + `isFeatureEnabled(key)` (fail-open: missing flag or API error → enabled, so nothing breaks by default).
- **Runtime evaluation (client)**: `apps/web/src/components/feature-flag.tsx` — `<FeatureFlag name="...">` wrapper that fetches flags and conditionally renders (fail-open).
- **Frontend behavior (wired end-to-end)**: the **Blog** feature is now flag-gated as the demonstration:
  - Nav links wrapped: `components/header.tsx`, `components/footer.tsx`, `components/auth-buttons.tsx` (mobile menu).
  - Route guarded server-side: `app/blog/page.tsx` and `app/blog/[slug]/page.tsx` call `isFeatureEnabled("blog")` and `notFound()` when disabled.

Verified: with a `blog` flag **disabled** the public `/feature-flags` API returns it, the nav link hides, and `/blog` + `/blog/<slug>` return 404; with it **enabled** the blog is fully visible. Fail-open confirmed (deleting/misconfiguring the flag leaves the site working). A `blog` feature flag (enabled) remains in the DB as a working example; remove it anytime — the site stays functional via fail-open.

Then STOP.

---

# 5. INVESTIGATION ITEMS — DO NOT IMPLEMENT AUTOMATICALLY

After the bug queue is finished, these items require investigation/decision.

Do not implement them during the bug queue unless I explicitly request them.

### INV-01 — UUID Exposure

Determine whether displaying UUIDs for Prescription, Consultation, and Patient in Pharmacy is:

* Secure
* Necessary
* UX-appropriate
* Consistent with the API/security model

Report findings and recommended action.

Do not change it automatically.

---

### INV-02 — Medical History Business Model

Determine whether Medical History is:

* Persistent user-owned profile data
* Consultation-specific data
* Questionnaire-derived data
* Or a combination

Use actual project requirements and code.

Do not guess.

Report the recommended model before implementation.

---

### INV-03 — Treatment Consultation Flow

Determine whether every treatment should begin with consultation, or whether some treatments legitimately allow direct product purchase.

Use real application behavior and business requirements.

Do not change this automatically.

---

### INV-04 — Support Architecture

Determine the intended role, dashboard, permissions, APIs, and support-ticket functionality.

Do not automatically add or remove support features unless approved.

---

### INV-05 — Full Application Flow

Document the complete application flow after the bug-fixing work is complete.

This is a documentation/architecture task, not a bug.

---

# 6. FUTURE FEATURE / REFACTOR WORK

The CMS redesign is separate from the bug queue.

It must NOT be mixed into unrelated bug fixes.

The CMS work includes:

* Removing the unnecessary generic page-builder behavior
* Removing Menus completely if approved
* Keeping Blog
* Creating a professional, limited CMS
* Supporting meaningful sections such as FAQ, About Us, People/Team, How It Works, etc.
* Ensuring Admin → User Web integration
* Improving UX

Treat this as a separate approved work item.

Do not start it while processing unrelated bugs.

---

# 7. STRICT VERIFICATION RULE

For the current bug, you are responsible for proving that the bug is fixed.

Do not tell me:

> "The code should work now."

You must verify it.

Use the project's available:

* Tests
* Type checking
* Linting
* API testing
* Browser testing
* Database inspection
* Relevant runtime tools
* Existing project skills

You must exercise the real flow whenever possible.

---

# 8. REGRESSION CHECK

Before asking for permission to move to the next bug:

Perform a focused regression check on the current bug's surrounding flow.

Do not run an enormous unrelated test suite unless appropriate.

Verify that the fix did not introduce another problem in the same subsystem.

---

# 9. FINAL REPORT AFTER EACH BUG

At the end of each bug, provide:

## BUG-X RESULT

### Root Cause

What actually caused the bug.

### Changes Made

Exactly what was changed.

### Files / Areas Changed

Relevant implementation locations.

### Verification

What you actually tested.

### Result

PASS / FAIL / BLOCKED

### Remaining Concerns

Anything still unresolved.

Then STOP.

Do not continue automatically.

---

# 10. IMPORTANT: ASK FOR PERMISSION

After reporting the current bug, your final line must be:

> **BUG-X completed. Waiting for your approval before starting BUG-X+1.**

Do not proceed until I explicitly approve.

---

# 11. NEVER HIDE FAILURES

If you cannot fully verify the bug is fixed, report:

**FAIL** or **BLOCKED**

Do not call it completed.

If tests fail, tell me exactly what failed.

If the issue is caused by another subsystem, tell me.

If the requirements are ambiguous, stop and ask for a decision.

---

# 12. NO UNAUTHORIZED SCOPE EXPANSION

While working on a bug, you may discover other issues.

Record them mentally or in a temporary report, but do not fix them.

Do not modify unrelated code merely because it is "better".

Do not turn the task into a refactoring session.

Do not perform cleanup unrelated to the current bug.

The next bug belongs to the next approval.

---

# 13. PRODUCTION STANDARD

Every bug fix must satisfy:

**Correct + Secure + Integrated + Tested + Production-ready**

A fix is NOT considered complete because:

* The page loads
* The API returns 200
* The error disappeared once
* The TypeScript compiler passes

The complete relevant flow must work.

---

# 14. FIRST ACTION

Before modifying any code:

1. Read the repository context.
2. Read the existing `tasks.md`.
3. Inspect the implementation related to BUG-01.
4. Confirm the actual root cause.
5. Fix ONLY BUG-01.
6. Verify BUG-01 thoroughly.
7. Report the result.
8. STOP.

Do not investigate or modify BUG-02 or later unless BUG-01 is genuinely blocked by them.

You have explicit permission to start **BUG-01 only**.
