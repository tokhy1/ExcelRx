# Authors

The ExcelRx online pharmacy platform was jointly designed, architected, and developed by the following core software engineers:

- **Ghanem Helal Ghanem Ahmed**
- **Mohamed Ashraf Abdelmoneam El-tokhy**
- **Mohamed Sayed Mohamed El-Sayed**

---

## Areas of Contribution

Based on repository commit history, system architecture, and development artifacts, the core developers jointly contributed across the full lifecycle of the project:

### 1. System Architecture & Monorepo Structure
- Design and configuration of the Turborepo monorepo encompassing Next.js frontends (`apps/web`, `apps/admin`), NestJS backend modular monolith (`apps/api`), and shared workspace packages (`@excelrx/database`, `@excelrx/types`, `@excelrx/ui`, `@excelrx/utils`, `@excelrx/storage`, `@excelrx/email`, `@excelrx/config`).
- Architecture of type-safe contracts between frontend interfaces, Zod runtime validation DTOs, and PostgreSQL Drizzle ORM schemas.

### 2. Backend API & Clinical Services (`apps/api`)
- Implementation of the NestJS REST API supporting the clinical-to-commerce workflow:
  - Clinical consultation lifecycle and state machine (pending review, reviewing, approved, rejected, info required).
  - Questionnaire submission, response validation, and risk flagging.
  - Doctor review queue, justification logging, and prescription generation.
  - Pharmacist dispensing workflows, POM (Prescription-Only Medicine) gating, and batch verification.
  - Order state machine transitions with validated status history.
  - Stripe PaymentIntent integration, idempotent webhook handlers, and refund processing.

### 3. Frontend Web Storefront (`apps/web`)
- Implementation of the patient-facing Next.js App Router application:
  - Product catalog, search, and category navigation.
  - Treatment detail pages and consultation initiation flow.
  - Dynamic clinical questionnaire interface.
  - Custom UK delivery address management with London courier zone validation.
  - Direct OTC purchase and consultation-gated checkout journeys.
  - Patient account portal (prescriptions, consultations, orders, addresses, security, and DSAR tools).
  - Responsive layouts, design tokens, micro-animations, and trust badge integrations.

### 4. Admin & Operational Console (`apps/admin`)
- Design and development of the staff management dashboard:
  - Role-gated administration views for SuperAdmin, Admin, Doctor, Pharmacist, and Support staff.
  - Order processing, shipping management, CSV export, and financial refund issuance.
  - Catalog management (products, categories, treatments, and variants).
  - Real-time inventory tracking and variant stock adjustments.
  - S3-compatible media asset upload manager and CMS post editor.
  - Audit log explorer and user impersonation controls.

### 5. Database Schema & Data Modeling (`packages/database`)
- Relational schema modeling in Drizzle ORM covering 30+ tables across auth, RBAC, clinical consultations, catalog, commerce, inventory movements, audit trails, and user consents.
- Schema migrations, transactional data mutations, and comprehensive development seed scripts.

### 6. Security, RBAC & Regulatory Compliance
- Authentication infrastructure: Argon2id password hashing, JWT and refresh token rotation with reuse detection, and TOTP multi-factor authentication (MFA).
- 6-role RBAC security model enforced by server-side permission guards and declarative decorators.
- UK healthcare compliance:
  - Granular patient clinical consents (Terms, Health Data Processing, GP Notification) persisted to `user_consents` with immutable audit logging.
  - PECR-compliant cookie consent system with categorized cookie management.
  - Medicines non-returnable policy and refund non-restocking logic.
  - UK address canonicalization to ISO 3166-1 alpha-2 `GB` and strict postcode validation.

### 7. Storage, DevOps & Infrastructure
- S3-compatible object storage integration (MinIO in local development, AWS S3 in production) for invoices, consultation assets, and media.
- Docker Compose development and production orchestration, Nginx reverse proxy configuration, and security headers.
- SMTP email notification pipeline (MailHog in dev, AWS SES in prod).

### 8. Testing & Quality Assurance
- Automated Jest test suites covering authentication, session management, permissions guards, state machines, inventory movements, address normalization, and API integration.
- Playwright end-to-end smoke and compliance test suites.

---

## Provenance & Attribution Notice

This document records the original software engineering and architectural contributions made by the named developers to the project repository. It does not alter, replace, or supersede the licenses of any third-party open-source software utilized by the project, nor does it affect client-owned trademarks, branding, or contractual agreements governing the commercial deployment of the platform.
