# ExcelRx — UI Migration, Repository Analysis & Implementation Plan

> **STATUS: PLANNING ONLY**  
> **Strict Guardrail Enforced:** Zero source code modifications, package installs, refactoring, or script executions have been performed. All analysis, dependency mapping, and compatibility audits are complete and presented below for your explicit review and approval.

The detailed implementation plan has also been generated and saved to the [Implementation Plan](file:///C:/Users/SUDO/.gemini/antigravity-ide/brain/2ac1f1b4-2264-41a3-948d-5ae5e775a56a/implementation_plan.md) artifact.

---

## 1. Executive Summary

This document presents a comprehensive, production-grade architectural analysis and migration plan to adapt the modern UI and design system from **`excel-rx-frontend`** (Vite + React 19 + Tailwind v4 + GSAP + Radix UI) into the production **`ExcelRx`** full-stack repository (Turborepo monorepo + Next.js 15 App Router + NestJS 11 + Drizzle ORM + PostgreSQL).

### Core Directives
1. **Target Framework Preserved:** The production application remains Next.js 15 App Router. No conversion to Vite or a pure SPA will occur.
2. **100% Architecture & Logic Preservation:** All existing authentication (JWT httpOnly cookies, CSRF protection, silent token refresh), 6-role RBAC enforcement, NestJS REST API, Drizzle database schemas, Stripe payments, dynamic clinical consultation flag evaluation, and SEO systems remain the authoritative source of truth.
3. **High Visual Fidelity:** All design tokens, rich micro-animations (ECG heartbeat, pharmaceutical aura pulses, floating medicine elements), custom canvas frame animations (192 WebP frames with GSAP ScrollTrigger), and the medical brand palette (`#002a54` deep navy, `#28c2c2` cyan/teal, `#40d6a9` mint green, `#f3ffff` surface brand, `Manrope` typography) will be migrated with exact fidelity.
4. **Planning Only:** No modifications have been made to either codebase.

---

## 2. Skills Used

The following skills were inspected and directly informed this analysis and migration design:

| Skill | Influence on Analysis & Planning |
| :--- | :--- |
| **`vercel-react-best-practices`** | Defined Server vs. Client Component boundaries in Next.js 15 App Router. Guided waterfall elimination (`Promise.all` in catalog data fetching), bundle size optimization (isolating heavy browser-only GSAP / canvas animations via `next/dynamic` with `{ ssr: false }`), avoiding barrel import bloat, and minimizing serialized props across RSC boundaries. |
| **`tailwind-design-system`** | Guided the migration strategy from Tailwind CSS v3 (used in `ExcelRx`) to Tailwind CSS v4 CSS-first configuration (`@theme` in CSS, `@custom-variant dark`, OKLCH/Hex token hierarchies, and keyframe animations). |
| **`ui-ux-pro-max`** | Guided visual design fidelity preservation, WCAG AA compliance (contrast ratios, 44×44px touch targets on mobile, visible focus rings), responsive typography scales, and UI density controls for dashboards vs marketing pages. |
| **`extract-design-system`** | Informed token normalization between the brand color palette (`#002a54`, `#28c2c2`, `#40d6a9`, `#f3ffff`) and component variants. |
| **`shadcn`** | Guided the integration of Radix UI primitives (`@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-avatar`, `@radix-ui/react-slot`, `class-variance-authority`, `tailwind-merge`, `clsx`) into the shared `@excelrx/ui` package. |
| **`seo-audit`** | Guided the preservation of `metadataBase`, dynamic Open Graph / Twitter metadata, structured data (`MedicalOrganization`, `BreadcrumbList`), self-referencing canonicals, feature-flagged `sitemap.ts`, and `robots.ts`. |
| **`writing-plans`** | Structured the implementation plan into granular, deterministic, testable, and dependency-ordered tasks with clear verification gates. |

---

## 3. Documentation Findings

### `ExcelRx` Documentation Review
- **Repository Architecture:** A Turborepo monorepo with 4 apps (`apps/web` on port 3000, `apps/admin` on port 3001, `apps/api` on port 4000, and `apps/cms` as a deferred Payload shell) and 6 shared packages (`@excelrx/database`, `@excelrx/types`, `@excelrx/utils`, `@excelrx/ui`, `@excelrx/config`, `@excelrx/email`).
- **RBAC & Authorization:** 6 distinct roles are enforced at the NestJS API layer: `SuperAdmin`, `Admin`, `Doctor`, `Pharmacist`, `Support`, `Customer/User`. UI role filtering must strictly match API policy.
- **Removed Schemas (Do NOT Re-add):** Previous refactoring removed `coupons`, `coupon_usage`, `cms_menus`, `cms_menu_items`, and `reviews` from the database. The UI must not attempt to re-introduce these models.
- **Pre-Launch Mode:** Controlled via `FEATURE_PUBLIC_LAUNCH`. When `false`, `RootLayout` renders `ComingSoonPage` without header/footer/cookie consent. Both modes must remain functional.
- **Package Build Requirement:** Apps import `@excelrx/*` packages via built `dist` bundles; package changes require a rebuild before app typechecks pass.

### `excel-rx-frontend` Documentation Review
- **Repository Architecture:** A single Vite + React 19 SPA with `react-router-dom` v7 containing 72 page files.
- **Styling Architecture:** Tailwind CSS v4 with `@theme` token definitions, custom animation keyframes, and `Manrope` font.
- **Data Layer:** Entirely static/mocked data files (`data/company.ts`, `data/conditions.ts`, `data/faqs.ts`, `data/products.ts`, `data/users.ts`, `data/regulatory.ts`).
- **Colocated Portals:** Admin, Doctor, and Pharmacist layouts are embedded in the SPA under `/admin`, `/doctor`, `/pharmacist` alongside the public marketing site.

---

## 4. Repository Architecture Comparison

```
┌────────────────────────────────────────────────────────────┐      ┌────────────────────────────────────────────────────────────┐
│               `excel-rx-frontend` (Vite SPA)              │      │                `ExcelRx` (Turborepo Monorepo)              │
├────────────────────────────────────────────────────────────┤      ├────────────────────────────────────────────────────────────┤
│ • React 19 Client-Only SPA (Vite + React Router)           │      │ • Next.js 15 App Router (RSC + SSR + Client Components)    │
│ • Single monolithic frontend directory                    │      │ • Monorepo: apps/web, apps/admin, apps/api, packages/*     │
│ • Local static mock JSON/TS files for all data             │      │ • Real NestJS 11 REST API + Drizzle ORM + PostgreSQL       │
│ • Tailwind CSS v4 (@theme in index.css)                    │      │ • Tailwind CSS v3 (in apps/web, apps/admin)                │
│ • Colocated Admin, Doctor, Pharmacist, Patient portals     │      │ • apps/web (port 3000) & apps/admin (port 3001) separate   │
│ • Pure client-side routing and state                       │      │ • JWT HttpOnly Cookies, CSRF, Stripe, MinIO, MailHog       │
│ • Static head / title tags                                 │      │ • Dynamic Next.js Metadata, sitemap.ts, robots.ts, JSON-LD │
└────────────────────────────────────────────────────────────┘      └────────────────────────────────────────────────────────────┘
```

---

## 5. `ExcelRx` Architecture That Must Be Preserved

1. **Authentication & Session Management:**
   - JWT stored in an `httpOnly` cookie with `Path=/`.
   - CSRF token header (`X-CSRF-Token`) on all mutating requests (`POST`, `PATCH`, `PUT`, `DELETE`).
   - `auth-store.ts` (Zustand) with silent token refresh on 401 and redirect path preservation.
   - `AuthProvider` and `AuthGuard` route wrappers.
2. **Server-Side Rendering & Data Fetching:**
   - `apps/web/src/lib/api.ts` server fetchers (`getCatalogProducts`, `getCatalogTreatments`, `getCatalogCategories`, `getFeaturedProducts`, `getBlogPosts`, etc.).
   - `apps/web/src/lib/api-client.ts` browser client for authenticated patient endpoints.
3. **Clinical Consultation System:**
   - Dynamic questionnaire runner at `/treatments/[slug]/consult` reading versioned templates and question flag rules (`auto-reject`, `refer`, `info-required`).
   - Doctor review queues and approval endpoints in NestJS API & `apps/admin`.
4. **Commerce & Checkout:**
   - `cart-store.ts` with local storage persistence and rehydration guard.
   - Stripe Elements integration (`StripeProvider`, `AddressElement`, `CardElement`, payment intents with idempotency keys).
   - Prescription dispensing workflow (inventory decrement upon pharmacist dispensing).
5. **SEO & Compliance:**
   - `sitemap.ts` with feature flag filtering and published post validation.
   - `robots.ts` with crawler disallow rules for authenticated routes.
   - `JsonLd` structured data (`MedicalOrganization`, `BreadcrumbList`).
   - `generateMetadata` on dynamic product, treatment, and blog pages.
6. **Admin Panel Separation:**
   - `apps/admin` on port 3001 with granular RBAC sidebar filtering, `/admin/stats/dashboard`, `/admin/badges`, and full audit logging.

---

## 6. `excel-rx-frontend` UI Architecture

1. **Brand & Color Palette:**
   - `--color-primary-brand`: `#002a54` (Deep Medical Navy)
   - `--color-primary-dark`: `#001b36` (Dark Section Navy)
   - `--color-accent-brand`: `#28c2c2` (Clinical Cyan / Teal)
   - `--color-accent-soft`: `#40d6a9` (Mint Green)
   - `--color-surface-brand`: `#f3ffff` (Ultra-light Ice Cyan)
   - `--color-surface-light`: `#ffffff` (Pure White)
   - `--color-ink-primary`: `#002a54`
   - `--color-ink-secondary`: `#334155`
   - `--color-ink-muted`: `#6b7280`
2. **Typography:**
   - Font Family: `Manrope` (`--font-sans`, `--font-heading`).
3. **Hero & Interactive Elements:**
   - `HeroEditorial`: Interactive mouse parallax movement + floating SVGs (capsules, scored tablets, medical crosses) with journey step animations.
   - `HowItWorks`: ScrollTriggered 192-frame 720p WebP sequential canvas animation depicting the end-to-end clinical workflow.
   - `StaggeredMenu`: GSAP-powered full-screen multi-layer navigation menu.
4. **Component System:**
   - Radix UI primitives (`@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-avatar`, `@radix-ui/react-tooltip`, `@radix-ui/react-separator`, `@radix-ui/react-slot`).
   - `lucide-react` icons throughout.

---

## 7. Page-by-Page Migration Map

| `excel-rx-frontend` Source Path | Target `ExcelRx` Route | Exists in `ExcelRx`? | Action & Strategy |
| :--- | :--- | :---: | :--- |
| `pages/Home.tsx` | `apps/web/src/app/home-page.tsx` | ✅ | **Merge UI:** Replace layout with `HeroEditorial`, `TrustStrip`, `SectionHeading`, 4-step process cards, `Band`, and dynamic live catalog/treatment feeds from `getCatalogTreatments()`. |
| `pages/HowItWorks.tsx` | `apps/web/src/app/how-it-works/page.tsx` | ❌ (New) | **Create Page:** Port canvas 192-frame sequence + GSAP ScrollTrigger as a Client Component with `{ ssr: false }`. |
| `pages/About.tsx` | `apps/web/src/app/about/page.tsx` | ✅ | **Replace UI:** Replace raw dummy HTML with rich regulatory & clinical governance layout (Superintendent Pharmacist, Prescriber doctor, GPhC/GMC verification). |
| `pages/RegulatoryInformation.tsx`| `apps/web/src/app/regulatory-information/page.tsx`| ❌ (New) | **Create Page:** Full regulatory disclosures, HIW registration, GPhC premises #9013248, ICO reference. |
| `pages/Faq.tsx` | `apps/web/src/app/faq/page.tsx` | ✅ | **Replace UI:** Integrate accordion-style categorised FAQs with `Accordion.tsx` primitive. |
| `pages/Conditions.tsx` | `apps/web/src/app/treatments/page.tsx` | ✅ | **Merge UI:** Style treatment category grid with cyan pills and cards while preserving live SSR fetch from `getCatalogTreatments()`. (Add rewrite `/conditions` → `/treatments`). |
| `pages/ConditionPage.tsx` | `apps/web/src/app/treatments/[slug]/page.tsx` | ✅ | **Merge UI:** Adopt rich layout ("About condition", "Do not use if", "How we assess", red flags) while binding `VariantSelector` and live consultation entry. |
| `pages/PharmacyMedicines.tsx` | `apps/web/src/app/products/page.tsx` | ✅ | **Merge UI:** Replace product catalog grid styling with POM/P badges and card hover styles while keeping live pagination, category filters, and search. |
| `pages/PharmacyMedicinePage.tsx`| `apps/web/src/app/products/[slug]/page.tsx`| ✅ | **Merge UI:** Integrate medicine product detail layout with stock checks, variant selector, and add-to-cart. |
| `pages/Contact.tsx` | `apps/web/src/app/contact/page.tsx` | ❌ (New) | **Create Page:** Contact info, Cardiff address, telephone, email, response times, and inquiry form. |
| `pages/Complaints.tsx` | `apps/web/src/app/complaints/page.tsx` | ❌ (New) | **Create Page:** Formal complaints procedure, timelines (48h acknowledge, 28d resolve), GPhC/HIW escalation info. |
| `pages/Delivery.tsx` | `apps/web/src/app/delivery/page.tsx` | ❌ (New) | **Create Page:** Royal Mail & DPD plain packaging, delivery timelines, tracking disclosures. |
| `pages/Safety.tsx` | `apps/web/src/app/safety/page.tsx` | ❌ (New) | **Create Page:** Patient safety, reporting adverse reactions via MHRA Yellow Card scheme, emergency numbers (999/111). |
| `pages/Privacy.tsx` | `apps/web/src/app/privacy-policy/page.tsx` | ✅ | **Replace UI:** Replace dummy text with compliant UK GDPR privacy notice. |
| `pages/CookiePolicy.tsx` | `apps/web/src/app/cookie-policy/page.tsx` | ✅ | **Replace UI:** Port cookie classification tables and preferences integration. |
| `pages/Terms.tsx` | `apps/web/src/app/terms/page.tsx` | ✅ | **Replace UI:** Port full terms & conditions, cancellation, refund policies for prescribed medicines. |
| `pages/Accessibility.tsx` | `apps/web/src/app/accessibility/page.tsx` | ❌ (New) | **Create Page:** WCAG 2.1 AA accessibility statement, keyboard navigation, screen reader support. |
| `pages/Blog.tsx` | `apps/web/src/app/blog/page.tsx` | ✅ | **Merge UI:** Modern card layout with reading times, tags, and category filters connected to `getBlogPosts()`. |
| `pages/BlogPost.tsx` | `apps/web/src/app/blog/[slug]/page.tsx` | ✅ | **Merge UI:** Rich editorial article layout, author credentials, JSON-LD article schema, and markdown rendering. |
| `pages/Login.tsx` | `apps/web/src/app/login/page.tsx` | ✅ | **Merge UI:** Style login card with brand navy/teal accents while preserving `auth-store` JWT cookie login and redirect. |
| `pages/Register.tsx` | `apps/web/src/app/register/page.tsx` | ✅ | **Merge UI:** Style registration form while keeping validation and API dispatch to `/auth/register`. |
| `pages/ForgotPassword.tsx` | `apps/web/src/app/forgot-password/page.tsx` | ✅ | **Merge UI:** Modern reset request card with live API call. |
| `pages/ResetPassword.tsx` | `apps/web/src/app/reset-password/page.tsx` | ✅ | **Merge UI:** Token-validated password reset with live API call. |
| `pages/VerifyEmail.tsx` | `apps/web/src/app/verify-email/page.tsx` | ✅ | **Merge UI:** Email verification status card. |
| `pages/MFA.tsx` | `apps/web/src/app/mfa/page.tsx` | ❌ (New) | **Create Page:** MFA code entry screen connected to `/auth/mfa/verify`. |
| `pages/Consultation*.tsx` (8 pages) | `apps/web/src/app/treatments/[slug]/consult/page.tsx` | ✅ | **Merge Flow:** Style the real dynamic questionnaire runner with the visual steps, progress bars, and outcome cards from the frontend mock pages. |
| `pages/AccountOverview.tsx` | `apps/web/src/app/account/page.tsx` | ✅ | **Merge UI:** Render dashboard overview with quick links to consultations, orders, and addresses. |
| `pages/AccountProfile.tsx` | `apps/web/src/app/account/profile/page.tsx` | ❌ (New sub-route)| **Create Sub-route:** Dedicated profile management form. |
| `pages/AccountOrders.tsx` | `apps/web/src/app/account/orders/page.tsx` | ✅ | **Merge UI:** Order history cards with live status badges. |
| `pages/AccountConsultations.tsx` | `apps/web/src/app/account/consultations/page.tsx`| ✅ | **Merge UI:** Consultation status timeline and review queue. |
| `pages/AccountAddresses.tsx` | `apps/web/src/app/account/addresses/page.tsx`| ✅ | **Merge UI:** Saved delivery addresses management. |
| `pages/AccountSecurity.tsx` | `apps/web/src/app/account/security/page.tsx` | ❌ (New sub-route)| **Create Sub-route:** Active session revocation, MFA setup, password update. |
| `pages/AccountMedicalHistory.tsx`| `apps/web/src/app/account/medical-history/page.tsx`| ✅ | **Merge UI:** Patient medical notes and past responses. |
| `pages/AccountNotifications.tsx`| `apps/web/src/app/account/notifications/page.tsx`| ❌ (New sub-route)| **Create Sub-route:** Notification preferences UI. |
| `pages/AccountDataExport.tsx` | `apps/web/src/app/account/data-export/page.tsx`| ❌ (New sub-route)| **Create Sub-route:** GDPR DSAR data export request. |
| `pages/Cart.tsx` | `apps/web/src/app/cart/page.tsx` | ✅ | **Merge UI:** Cart drawer/table with quantity selectors, UK VAT (20%), and free delivery indicator. |
| `pages/Checkout.tsx` | `apps/web/src/app/checkout/page.tsx` | ✅ | **Merge UI:** Multi-step layout embedding real Stripe Elements and live payment intent. |
| `pages/OrderConfirmation.tsx` | `apps/web/src/app/order-confirmation/page.tsx` | ❌ (New) | **Create Page:** Dedicated order success summary page. |
| `pages/Admin*.tsx` (12 pages) | `apps/admin/src/app/(dashboard)/*` | ✅ (in `apps/admin`)| **Adopt Design:** Modernize `apps/admin` cards, tables, and metric charts using the new UI components while preserving RBAC. |
| `pages/Doctor*.tsx` (4 pages) | `apps/admin/src/app/(dashboard)/consultations/*`| ✅ (in `apps/admin`)| **Adopt Design:** Modernize clinical review queue in `apps/admin`. |
| `pages/Pharmacist*.tsx` (3 pages)| `apps/admin/src/app/(dashboard)/pharmacy/*` | ✅ (in `apps/admin`)| **Adopt Design:** Modernize dispensing queue in `apps/admin`. |
| `pages/CMS*.tsx` (7 pages) | `apps/admin/src/app/(dashboard)/blog/*` | ✅ (in `apps/admin`)| **Adopt Design:** Modernize blog post editor in `apps/admin`. |
| `pages/NotFound.tsx` | `apps/web/src/app/not-found.tsx` | ✅ | **Replace UI:** High-fidelity 404 page with search and quick links. |

---

## 8. Shared Component Migration Map

| Component in `excel-rx-frontend` | Target Path in `ExcelRx` | Target Workspace | Purpose & Dependencies |
| :--- | :--- | :--- | :--- |
| `components/ui/button.tsx` | `packages/ui/src/button.tsx` | `@excelrx/ui` | CVA button variants (`primary`, `secondary`, `outline`, `ghost`, `link`) with Radix Slot. |
| `components/ui/card.tsx` | `packages/ui/src/card.tsx` | `@excelrx/ui` | Modular Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter. |
| `components/ui/badge.tsx` | `packages/ui/src/badge.tsx` | `@excelrx/ui` | Status badges (`default`, `secondary`, `destructive`, `outline`, `pom`, `otc`). |
| `components/ui/input.tsx` | `packages/ui/src/input.tsx` | `@excelrx/ui` | Styled input field with focus rings and error states. |
| `components/ui/table.tsx` | `packages/ui/src/table.tsx` | `@excelrx/ui` | Responsive data table primitives. |
| `components/ui/skeleton.tsx` | `packages/ui/src/skeleton.tsx` | `@excelrx/ui` | Animated loading placeholder. |
| `components/ui/separator.tsx` | `packages/ui/src/separator.tsx` | `@excelrx/ui` | Radix separator primitive. |
| `components/ui/avatar.tsx` | `packages/ui/src/avatar.tsx` | `@excelrx/ui` | Radix avatar with fallback initials. |
| `components/ui/tooltip.tsx` | `packages/ui/src/tooltip.tsx` | `@excelrx/ui` | Radix tooltip primitive. |
| `components/ui/dropdown-menu.tsx`| `packages/ui/src/dropdown-menu.tsx` | `@excelrx/ui` | Radix dropdown menu primitive. |
| `components/ui/sheet.tsx` | `packages/ui/src/sheet.tsx` | `@excelrx/ui` | Radix slide-out drawer (used for mobile navigation and cart). |
| `components/ui/breadcrumb.tsx` | `packages/ui/src/breadcrumb.tsx` | `@excelrx/ui` | Accessible breadcrumb navigation. |
| `components/ui/pagination.tsx` | `packages/ui/src/pagination.tsx` | `@excelrx/ui` | Accessible pagination controls. |
| `components/ui/Accordion.tsx` | `packages/ui/src/accordion.tsx` | `@excelrx/ui` | Expandable FAQ/details component. |
| `components/ui/SectionHeading.tsx`| `packages/ui/src/section-heading.tsx`| `@excelrx/ui` | Standardized section header with eyebrow, title, and intro text. |
| `components/ui/SafetyStrip.tsx` | `packages/ui/src/safety-strip.tsx` | `@excelrx/ui` | Regulatory emergency/safety banner. |
| `components/ui/TrustStrip.tsx` | `packages/ui/src/trust-strip.tsx` | `@excelrx/ui` | GPhC, UK Doctor, Discreet delivery trust icons. |
| `components/ui/Band.tsx` | `packages/ui/src/band.tsx` | `@excelrx/ui` | Full-width statement banner (cyan/navy). |
| `components/ui/CookieBanner.tsx`| `apps/web/src/components/cookie-banner.tsx`| `@excelrx/web` | Cookie consent manager integrated with privacy preferences. |
| `components/ui/HeroEditorial.tsx`| `apps/web/src/components/hero-editorial.tsx`| `@excelrx/web` | Interactive parallax hero with floating pills. |
| `components/ui/StaggeredMenu.tsx`| `apps/web/src/components/staggered-menu.tsx`| `@excelrx/web` | GSAP staggered navigation menu. |
| `components/layout/Header.tsx` | `apps/web/src/components/header.tsx` | `@excelrx/web` | Header with marquee registration banner, search, navigation, cart badge, auth buttons. |
| `components/layout/Footer.tsx` | `apps/web/src/components/footer.tsx` | `@excelrx/web` | Footer with 3-column regulatory disclosure, GPhC links, legal navigation. |
| `components/layout/AccountLayout.tsx`| `apps/web/src/app/account/layout.tsx` | `@excelrx/web` | Patient portal sidebar layout. |
| `components/shadcn-studio/*` | `apps/admin/src/components/widgets/*` | `@excelrx/admin`| Admin dashboard metric cards and transaction tables. |

---

## 9. Styling Migration Plan

1. **Tailwind CSS Strategy:**
   - Integrate Tailwind CSS v4 CSS-first configuration via `@import "tailwindcss";` and `@theme` into `apps/web/src/app/global.css` (and `apps/admin/src/app/global.css`).
   - Define exact color tokens, typography scales, and keyframe animations:
     ```css
     @theme {
       --color-primary-brand: #002a54;
       --color-primary-dark: #001b36;
       --color-accent-brand: #28c2c2;
       --color-accent-soft: #40d6a9;
       --color-surface-brand: #f3ffff;
       --color-surface-light: #ffffff;
       --color-ink-primary: #002a54;
       --color-ink-secondary: #334155;
       --color-ink-muted: #6b7280;
       
       --font-sans: "Manrope", var(--font-inter), system-ui, sans-serif;
       --font-heading: "Manrope", system-ui, sans-serif;
     }
     ```
2. **Elimination of Conflicts:**
   - Deprecate old green (`#1a5c3a`) / brown (`#c4956a`) color tokens in favor of the new medical brand palette.
   - Retain utility classes (`container-page`, `heading-xl`, `card-product`) with mapped tokens to prevent style breakage.

---

## 10. Asset Migration Plan

1. **Asset Transfer:**
   - Copy `excel-rx-frontend/public/logos/*` → `ExcelRx/apps/web/public/logos/`
   - Copy `excel-rx-frontend/public/media/*` → `ExcelRx/apps/web/public/media/` (including all 192 frames in `/media/frames/`)
   - Copy `excel-rx-frontend/public/favicon.svg` and `icons.svg` → `ExcelRx/apps/web/public/`
2. **Social Icons:**
   - Migrate `src/assets/svg/*.tsx` to `packages/ui/src/icons/` as reusable React SVG icon components.
3. **Image Optimization:**
   - Use `next/image` for static and catalog images with responsive `sizes` attributes to eliminate layout shifts (CLS < 0.1).
4. **Font Integration:**
   - Load `Manrope` via `next/font/google` in `apps/web/src/app/layout.tsx` for zero-render-blocking font delivery.

---

## 11. Routing Integration Plan

1. **Next.js App Router Conventions:**
   - Convert all `react-router-dom` links (`<Link to="...">`, `<NavLink>`) to `next/link` (`<Link href="...">`).
   - Convert `useLocation().pathname` → `usePathname()`.
   - Convert `useNavigate()` → `useRouter().push()`.
   - Convert `useParams()` → Next.js route segment parameters (`params`).
   - Convert query string access → `useSearchParams()`.
2. **Redirects & Aliases:**
   - Configure rewrites/redirects in `next.config.ts` for user convenience:
     - `/conditions` → `/treatments`
     - `/conditions/:slug` → `/treatments/:slug`
     - `/pharmacy-medicines` → `/products`
     - `/pharmacy-medicines/:slug` → `/products/:slug`

---

## 12. API & Data Integration Plan

1. **Elimination of Static Mock Data:**
   - Replace `data/products.ts` with real `getCatalogProducts()` SSR calls.
   - Replace `data/conditions.ts` with real `getCatalogTreatments()` SSR calls.
   - Replace `data/blog.ts` with real `getBlogPosts()` SSR calls.
   - Replace `data/users.ts` mock cart with `useCartStore` and mock user with `useAuth()`.
2. **Static Regulatory Truth Data:**
   - Move `data/company.ts`, `data/regulatory.ts`, and `data/faqs.ts` to `packages/utils/src/constants/` so company registration details (GPhC #9013248, GMC #7042110, HIW #01433RM) remain consistent across all apps and email templates.

---

## 13. SEO Preservation Plan

1. **Metadata & Open Graph:**
   - Preserve `metadataBase: new URL(SITE_URL)` in `RootLayout`.
   - Ensure every migrated page exports a dedicated `Metadata` object or `generateMetadata` function with title, description, and canonical URL.
2. **Structured Data (JSON-LD):**
   - Retain `MedicalOrganization` schema on the homepage.
   - Retain `BreadcrumbList` on catalog and condition pages.
   - Add `Product` and `Article` schema where applicable.
3. **Robots & Sitemap:**
   - Retain `robots.ts` disallow list for private routes (`/account`, `/checkout`, `/admin`, `/login`, etc.).
   - Retain `sitemap.ts` dynamic slug fetching for products, treatments, and published blog posts.

---

## 14. Responsive Design Considerations

1. **Breakpoints:**
   - Mobile: `< 640px` (single column cards, full-width buttons, collapsible hamburger menu, stacked summary).
   - Tablet: `640px - 1023px` (2-column grids, adjusted hero padding).
   - Desktop: `1024px - 1279px` (3-column grids, horizontal nav links, sticky sidebars).
   - Large Desktop: `≥ 1280px` (`max-w-7xl` centered container).
2. **Mobile Nav & Cart Drawer:**
   - Use Radix Sheet for mobile navigation drawer.
3. **Touch Targets:**
   - Minimum 44×44px interactive tap target size for all mobile buttons, dropdown items, and navigation links.
4. **Canvas Performance:**
   - Dynamic canvas resizing for `HowItWorks` frame sequence with reduced resolution fallback on mobile devices.

---

## 15. Missing Pages in `ExcelRx` (To Be Added)

These pages exist in `excel-rx-frontend` and provide critical regulatory and informational value. They will be created in `apps/web/src/app/`:

1. `apps/web/src/app/how-it-works/page.tsx`
2. `apps/web/src/app/regulatory-information/page.tsx`
3. `apps/web/src/app/contact/page.tsx`
4. `apps/web/src/app/complaints/page.tsx`
5. `apps/web/src/app/delivery/page.tsx`
6. `apps/web/src/app/safety/page.tsx`
7. `apps/web/src/app/accessibility/page.tsx`
8. `apps/web/src/app/order-confirmation/page.tsx`
9. `apps/web/src/app/mfa/page.tsx`
10. `apps/web/src/app/account/profile/page.tsx`
11. `apps/web/src/app/account/security/page.tsx`
12. `apps/web/src/app/account/notifications/page.tsx`
13. `apps/web/src/app/account/data-export/page.tsx`

---

## 16. Extra `ExcelRx` Pages (To Be Retained & Styled)

These production pages exist in `ExcelRx` and have no direct equivalent in `excel-rx-frontend`. They must be retained and updated with the new design system:

1. `apps/web/src/app/waitlist-verify/page.tsx` (Waitlist token verification flow)
2. `apps/web/src/app/treatments/[slug]/consult/page.tsx` (Dynamic clinical questionnaire runner with flag evaluation)
3. `apps/web/src/app/account/support/page.tsx` (Support ticket creation and messaging)
4. `apps/web/src/app/account/consultations/[id]/page.tsx` (Detailed consultation audit status, revision flow)
5. `apps/web/src/app/account/orders/[id]/page.tsx` (Order tracking and receipt)
6. `apps/web/src/app/coming-soon-page.tsx` (Pre-launch mode placeholder)
7. All `apps/admin/src/app/(dashboard)/*` internal management pages (RBAC-gated)

---

## 17. Vite → Next.js Compatibility Issues

| Vite / SPA Pattern | Next.js App Router Adaptation | Impact / Notes |
| :--- | :--- | :--- |
| `import.meta.env.*` | `process.env.NEXT_PUBLIC_*` or server `process.env.*` | Fixes environment variable reads. |
| `react-router-dom` (`useLocation`, `useNavigate`, `Link`) | `next/navigation` (`usePathname`, `useRouter`) & `next/link` | Aligns navigation with Next.js router. |
| `window` / `document` direct access during render | Wrap in `useEffect` or isolate into `"use client"` components | Prevents SSR hydration mismatch. |
| Canvas & GSAP ScrollTrigger (`HowItWorks`) | `"use client"` component loaded with `next/dynamic(() => ..., { ssr: false })` | Eliminates SSR crash and reduces initial JS bundle. |
| Relative asset paths (`/media/...`) | Referenced from `apps/web/public/` | Supported natively in Next.js. |
| CSS `@import "tailwindcss";` | PostCSS configuration update with `@tailwindcss/postcss` or Tailwind v4 | Ensures CSS builds cleanly in Turborepo. |

---

## 18. Risks & Proposed Solutions

| Risk | Impact | Mitigation Strategy |
| :--- | :---: | :--- |
| **Hydration mismatch on animated components** | Medium | Isolate interactive animations (`HeroEditorial`, `StaggeredMenu`, `HowItWorks`) into client components and use `useEffect` for browser-dependent states. |
| **Canvas animation performance on low-end mobile** | Medium | Implement image preloading throttle and frame skipping if frame rate drops below 30 FPS. |
| **Tailwind version incompatibility** | High | Migrate `apps/web` and `apps/admin` to Tailwind CSS v4 using `@tailwindcss/postcss`, keeping shared token definitions in CSS variables. |
| **Accidental re-introduction of deleted schema models** | Critical | Strict rule: do not recreate `coupons`, `cms_menus`, or `reviews`. Cart and admin UI will exclude coupon inputs. |
| **Breaking pre-launch mode** | High | Ensure `FEATURE_PUBLIC_LAUNCH=false` continues to render `ComingSoonPage` correctly without layout leaks. |
| **Stripe checkout regression** | Critical | Preserve existing `StripeProvider`, `AddressElement`, and idempotency key handling without replacing with mock checkout forms. |

---

## 19. Proposed File-Level Changes

### Files to Modify
- `packages/ui/package.json` (Add Radix primitives, Lucide, CVA, tailwind-merge)
- `packages/ui/src/index.ts` (Export new component primitives)
- `packages/utils/src/constants/` (Add regulatory, company, and FAQ constants)
- `apps/web/package.json` (Add gsap, recharts, @radix-ui dependencies)
- `apps/web/src/app/global.css` (Update to Tailwind v4 @theme and brand tokens)
- `apps/web/src/app/layout.tsx` (Add Manrope font, update Header/Footer integration)
- `apps/web/src/app/page.tsx` & `apps/web/src/app/home-page.tsx` (Adopt HeroEditorial & new layout)
- `apps/web/src/app/about/page.tsx` (Update layout)
- `apps/web/src/app/faq/page.tsx` (Update with Accordion)
- `apps/web/src/app/treatments/page.tsx` & `apps/web/src/app/treatments/[slug]/page.tsx` (Adopt Condition cards)
- `apps/web/src/app/products/page.tsx` & `apps/web/src/app/products/[slug]/page.tsx` (Adopt Medicine cards)
- `apps/web/src/app/cart/page.tsx` & `apps/web/src/app/checkout/page.tsx` (Modernize UI while keeping Stripe)
- `apps/web/src/app/account/layout.tsx` & `apps/web/src/app/account/page.tsx` (Modernize patient portal)
- `apps/web/src/app/login/page.tsx` & `apps/web/src/app/register/page.tsx` (Modernize auth forms)
- `apps/web/src/app/blog/page.tsx` & `apps/web/src/app/blog/[slug]/page.tsx` (Modernize blog)
- `apps/admin/src/app/(dashboard)/layout.tsx` & `page.tsx` (Modernize admin dashboard)

### Files to Create
- `packages/ui/src/button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `table.tsx`, `skeleton.tsx`, `separator.tsx`, `avatar.tsx`, `tooltip.tsx`, `dropdown-menu.tsx`, `sheet.tsx`, `breadcrumb.tsx`, `pagination.tsx`, `accordion.tsx`, `section-heading.tsx`, `safety-strip.tsx`, `trust-strip.tsx`, `band.tsx`
- `apps/web/src/components/hero-editorial.tsx`, `staggered-menu.tsx`, `cookie-banner.tsx`, `page-transition.tsx`
- `apps/web/src/app/how-it-works/page.tsx`
- `apps/web/src/app/regulatory-information/page.tsx`
- `apps/web/src/app/contact/page.tsx`
- `apps/web/src/app/complaints/page.tsx`
- `apps/web/src/app/delivery/page.tsx`
- `apps/web/src/app/safety/page.tsx`
- `apps/web/src/app/accessibility/page.tsx`
- `apps/web/src/app/order-confirmation/page.tsx`
- `apps/web/src/app/mfa/page.tsx`
- `apps/web/src/app/account/profile/page.tsx`
- `apps/web/src/app/account/security/page.tsx`
- `apps/web/src/app/account/notifications/page.tsx`
- `apps/web/src/app/account/data-export/page.tsx`

### Files to Move / Assets to Copy
- Copy `excel-rx-frontend/public/logos/*` → `apps/web/public/logos/`
- Copy `excel-rx-frontend/public/media/*` → `apps/web/public/media/`
- Copy `excel-rx-frontend/public/favicon.svg` → `apps/web/public/favicon.svg`

### Files That Must Remain Untouched
- `apps/api/**` (NestJS backend controllers, services, guards, modules)
- `packages/database/src/schema/**` (Database Drizzle schema)
- `packages/database/src/migrations/**` (Database migrations)
- `docker/**` (Docker compose, Postgres, MinIO, MailHog configs)
- `turbo.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` (Monorepo configuration)

---

## 20. Recommended Migration Order

```
┌────────────────────────────────────────────────────────┐
│  Phase 1: Dependencies, Global Styling & Design Tokens  │
│  - Update Tailwind configuration and global.css tokens │
│  - Install Radix, Lucide, GSAP, CVA in @excelrx/ui     │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Phase 2: Core Primitives & Shared UI Components       │
│  - Build button, card, badge, input, table, accordion  │
│  - Rebuild @excelrx/ui package                         │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Phase 3: Global Shell & Layouts                       │
│  - Migrate Header, Footer, Marquee, CookieBanner       │
│  - Implement Manrope font and RootLayout integration   │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Phase 4: Public Marketing & Informational Pages       │
│  - Home (HeroEditorial), HowItWorks (Canvas GSAP)      │
│  - About, Regulatory, FAQs, Complaints, Safety, Contact│
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Phase 5: Catalog, Treatment & Consultation Flow       │
│  - Treatments page & detail with VariantSelector       │
│  - Products catalog & detail with Stock check          │
│  - Dynamic consultation questionnaire runner styling   │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Phase 6: Patient Account Portal & Checkout            │
│  - Account overview & sub-routes (profile, security)   │
│  - Cart drawer & Stripe checkout UI integration        │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Phase 7: Admin Panel UI Modernization                 │
│  - Modernize apps/admin cards, charts, and tables      │
│  - Verify RBAC role filtering on all routes            │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Phase 8: SEO, Responsive & Accessibility Verification │
│  - Validate metadata, sitemap.ts, robots.ts, JSON-LD   │
│  - Mobile breakpoint and touch target testing          │
└──────────────────────────┬─────────────────────────────┘
                           │
┌──────────────────────────▼─────────────────────────────┐
│  Phase 9: Full Monorepo Typecheck & Build Gate         │
│  - pnpm build, pnpm typecheck, pnpm lint               │
└────────────────────────────────────────────────────────┘
```

---

## 21. Verification / Testing Plan

### Automated Verification
- `pnpm lint` — ESLint verification across all packages and apps.
- `pnpm typecheck` — TypeScript strict type check across all monorepo workspaces.
- `pnpm build` — Full Turborepo production build of `@excelrx/web`, `@excelrx/admin`, `@excelrx/api`.

### Manual & Visual Verification
1. **Visual & Styling:** Check brand navy (`#002a54`) and cyan (`#28c2c2`) palette, `Manrope` typography, card shadows, hover transitions.
2. **Animation & Interaction:** Verify `HeroEditorial` parallax on mouse move, `HowItWorks` canvas frame scrubbing on scroll, `StaggeredMenu` open/close transitions.
3. **Responsive Breakpoints:** Test at 375px (mobile), 768px (tablet), 1280px (desktop), 1920px (large screen).
4. **Functional & Flow:**
   - Test user registration, login, logout, and token refresh.
   - Test product search, filter, and add-to-cart.
   - Test treatment consultation submission and flag evaluation.
   - Test Stripe checkout with test card `4242 4242 4242 4242`.
5. **SEO & Accessibility:**
   - Verify `robots.txt` and `sitemap.xml` response.
   - Verify Open Graph preview tags and JSON-LD structured data.
   - Verify keyboard navigation and screen-reader skip-to-content links.

---

## 22. Decisions Requiring Approval

Please review and confirm your approval on the following key decisions before execution starts:

1. **Canonical URLs & Aliases:**
   - Keep `/treatments` and `/products` as canonical Next.js routes while setting up `/conditions` and `/pharmacy-medicines` as Next.js rewrites/redirects.
   --- "no not approved" ---
2. **Tailwind Version Upgrade:**
   - Upgrade `apps/web` and `apps/admin` styling to Tailwind CSS v4 to natively support the `@theme` CSS tokens from `excel-rx-frontend`.
   --- "go ahead, approved!" ---
3. **Canvas Frame Animation in `HowItWorks`:**
   - Include all 192 WebP frames (~10MB total) in `apps/web/public/media/frames/` for the interactive GSAP scroll animation.
   --- "go ahead, approved!" ---
4. **Account Section Structure:**
   - Split the single account tab page into clean sub-routes (`/account/profile`, `/account/security`, `/account/notifications`, `/account/data-export`) matching the sidebar navigation.
   --- "go ahead, approved!" ---

---

> **Awaiting your explicit feedback and approval on the plan before any code or file modifications begin.**