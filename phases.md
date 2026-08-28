# ExcelRx — UI Migration, Repository Analysis & Implementation Plan

> **Status:** User Approved Decisions Incorporated  
> **Source UI Repository:** `excel-rx-frontend` (Vite + React 19 + Tailwind v4 + GSAP + Radix UI)  
> **Target Full-Stack Repository:** `ExcelRx` (Turborepo + Next.js 15 App Router + NestJS 11 + Drizzle ORM PostgreSQL)

---

## 1. Executive Summary

This document presents the approved implementation plan to adapt the modern, high-fidelity UI from `excel-rx-frontend` into the production `ExcelRx` application.

### Key Objectives & Approved Decisions
1. **Target Architecture Intact:** Next.js 15 (App Router) monorepo with NestJS backend, Drizzle ORM, and PostgreSQL.
2. **Routing Decision (Approved):** Keep canonical Next.js routes `/treatments`, `/treatments/[slug]`, `/products`, `/products/[slug]`. All UI links from the new frontend (`/conditions` -> `/treatments`, `/pharmacy-medicines` -> `/products`) will be mapped directly to these canonical routes without creating separate aliases or redirect layers.
3. **Tailwind Version (Approved):** Upgrade styling in `apps/web` and `apps/admin` to Tailwind CSS v4 CSS-first `@theme` configuration.
4. **Interactive Canvas (Approved):** Include all 192 WebP frames in `apps/web/public/media/frames/` for the interactive GSAP scroll animation in `HowItWorks`.
5. **Account Structure (Approved):** Split the account section into clean sub-routes (`/account/profile`, `/account/security`, `/account/notifications`, `/account/data-export`) matching the sidebar navigation.
6. **100% Architecture & Logic Preservation:** All authentication (JWT httpOnly cookies, CSRF protection, silent token refresh), 6-role RBAC enforcement, NestJS REST API, Drizzle database schemas, Stripe payments, dynamic clinical consultation flag evaluation, and SEO systems remain authoritative.

---

## 2. Skills Used

| Skill | Influence on Migration |
| :--- | :--- |
| **`vercel-react-best-practices`** | Next.js 15 App Router Server vs. Client Component boundaries, waterfall elimination, dynamic imports (`next/dynamic` with `{ ssr: false }`) for browser-only canvas/GSAP components, and avoiding barrel imports. |
| **`tailwind-design-system`** | Tailwind CSS v4 CSS-first `@theme` configuration, semantic token hierarchy, and custom animation keyframes. |
| **`ui-ux-pro-max`** | Visual design fidelity, WCAG AA compliance (contrast ratios, 44×44px touch targets on mobile, visible focus rings), and responsive typography scales. |
| **`shadcn`** | Integration of Radix UI primitives (`@radix-ui/react-dialog`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-avatar`, `@radix-ui/react-slot`, `class-variance-authority`, `tailwind-merge`, `clsx`) into the shared `@excelrx/ui` package. |
| **`seo-audit`** | Preservation of `metadataBase`, dynamic Open Graph / Twitter metadata, structured data (`MedicalOrganization`, `BreadcrumbList`), self-referencing canonicals, `sitemap.ts`, and `robots.ts`. |
| **`writing-plans`** | Granular, bite-sized, deterministic, and testable task decomposition. |

---

## 3. Phased Implementation Plan

### Phase 1: Dependencies, Global Styling & Design Tokens
- Update `@excelrx/ui` and `apps/web` dependencies (add `@radix-ui/*`, `lucide-react`, `class-variance-authority`, `tailwind-merge`, `clsx`, `gsap`, `recharts`).
- Configure Tailwind CSS v4 and `@theme` tokens in `apps/web/src/app/global.css` and `apps/admin/src/app/global.css`.
- Port brand color tokens (`#002a54`, `#28c2c2`, `#40d6a9`, `#f3ffff`, etc.), font families (`Manrope`), and animation keyframes.
- Copy static assets (`logos/*`, `media/*` including all 192 WebP frames in `media/frames/`, `favicon.svg`, `icons.svg`) to `apps/web/public/`.
- Add regulatory and company constants (`data/company.ts`, `data/regulatory.ts`, `data/faqs.ts`) into `packages/utils/src/constants/`.

### Phase 2: Shared UI Primitives (`@excelrx/ui`)
- Create shared Radix UI + CVA primitives: `button.tsx`, `card.tsx`, `badge.tsx`, `input.tsx`, `table.tsx`, `skeleton.tsx`, `separator.tsx`, `avatar.tsx`, `tooltip.tsx`, `dropdown-menu.tsx`, `sheet.tsx`, `breadcrumb.tsx`, `pagination.tsx`, `accordion.tsx`, `section-heading.tsx`, `safety-strip.tsx`, `trust-strip.tsx`, `band.tsx`.
- Create SVG icon components in `packages/ui/src/icons/`.
- Build `@excelrx/ui` (`pnpm --filter=@excelrx/ui build` / typecheck).

### Phase 3: Global Shell & Layouts
- Update `apps/web/src/app/layout.tsx` to load `Manrope` font via `next/font/google`.
- Create modern `Header` component with marquee banner, navigation, search, cart badge, and auth buttons.
- Create modern `Footer` component with 3-column regulatory disclosure, GPhC links, legal navigation.
- Implement `CookieBanner` component integrated with privacy preferences.
- Implement `AccountLayout` with sidebar navigation in `apps/web/src/app/account/layout.tsx`.

### Phase 4: Public Marketing & Informational Pages
- **Home:** Update `apps/web/src/app/home-page.tsx` with `HeroEditorial`, `TrustStrip`, `SectionHeading`, 4-step process cards, and `Band`.
- **How It Works:** Create `apps/web/src/app/how-it-works/page.tsx` with canvas 192-frame scrubbing animation and GSAP ScrollTrigger (client component with `{ ssr: false }`).
- **About:** Update `apps/web/src/app/about/page.tsx` with regulatory and clinical governance layout (Superintendent Pharmacist, Prescriber doctor, GPhC/GMC verification).
- **Regulatory Information:** Create `apps/web/src/app/regulatory-information/page.tsx`.
- **FAQ:** Update `apps/web/src/app/faq/page.tsx` with `Accordion` component and categorised FAQs.
- **Contact:** Create `apps/web/src/app/contact/page.tsx`.
- **Complaints:** Create `apps/web/src/app/complaints/page.tsx`.
- **Delivery:** Create `apps/web/src/app/delivery/page.tsx`.
- **Safety:** Create `apps/web/src/app/safety/page.tsx`.
- **Privacy & Terms & Cookie Policy:** Update `apps/web/src/app/privacy-policy/page.tsx`, `terms/page.tsx`, `cookie-policy/page.tsx`.
- **Accessibility:** Create `apps/web/src/app/accessibility/page.tsx`.
- **404:** Update `apps/web/src/app/not-found.tsx`.

### Phase 5: Catalog, Treatments & Dynamic Consultation Flow
- **Treatments Catalog:** Update `apps/web/src/app/treatments/page.tsx` with the new condition card grid while keeping SSR data fetch from `getCatalogTreatments()`.
- **Treatment Detail:** Update `apps/web/src/app/treatments/[slug]/page.tsx` with rich clinical condition sections, red flags, FAQs, and `VariantSelector`.
- **Dynamic Consultation Runner:** Style `apps/web/src/app/treatments/[slug]/consult/page.tsx` with the multi-step questionnaire cards, progress bar, choice buttons, and outcome states from the frontend mockups while keeping the real backend dynamic template / flag evaluation logic.
- **Products Catalog:** Update `apps/web/src/app/products/page.tsx` with medicine cards, POM/P badges, category filters, and pagination.
- **Product Detail:** Update `apps/web/src/app/products/[slug]/page.tsx` with gallery, variant selector, and add-to-cart.
- **Blog:** Update `apps/web/src/app/blog/page.tsx` and `apps/web/src/app/blog/[slug]/page.tsx` with article cards and reading times.

### Phase 6: Patient Account Portal, Cart & Checkout
- **Account Overview:** Update `apps/web/src/app/account/page.tsx` with quick summary cards.
- **Account Sub-routes:** Create `/account/profile`, `/account/security`, `/account/notifications`, `/account/data-export`.
- **Orders & Consultations:** Update `/account/orders/page.tsx`, `/account/consultations/page.tsx`, and detail views.
- **Cart:** Update `apps/web/src/app/cart/page.tsx` with quantity controls, VAT calculation, and free shipping threshold.
- **Checkout:** Update `apps/web/src/app/checkout/page.tsx` with multi-step styling wrapping real Stripe Elements, payment intent creation, and idempotency key handling.
- **Order Confirmation:** Create `apps/web/src/app/order-confirmation/page.tsx`.
- **Auth Pages:** Modernize `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, and create `/mfa`.

### Phase 7: Admin Panel UI Modernization (`apps/admin`)
- Update `apps/admin/src/app/global.css` with the new design system tokens.
- Modernize `apps/admin/src/components/admin-sidebar.tsx`, `admin-header.tsx`, and dashboard widgets with Recharts and metric cards.
- Retain exact RBAC role filtering on all admin routes.

### Phase 8: SEO, Responsive & Accessibility Verification
- Verify metadata, `generateMetadata`, JSON-LD schema (`MedicalOrganization`, `BreadcrumbList`), `sitemap.ts`, `robots.ts`.
- Test responsive layouts at mobile (375px), tablet (768px), and desktop (1280px).
- Verify keyboard navigation and screen-reader accessibility.

### Phase 9: Full Monorepo Typecheck & Build Gate
- Execute `pnpm lint`, `pnpm typecheck`, and `pnpm build` across all packages and apps to guarantee zero errors.

---

## 4. Verification Plan

### Automated
```bash
pnpm lint
pnpm typecheck
pnpm build
```

### Functional Validation
- User Registration & JWT Cookie Login with silent refresh
- Product Search, Filtering, and Cart management
- Dynamic Consultation Submission with flag evaluation
- Stripe Checkout execution with test card `4242 4242 4242 4242`
- Admin dashboard stats and role-based permissions
- SEO routes (`/sitemap.xml`, `/robots.txt`) and schema inspection
