# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Verified QCU Buyers:** Enrolled Quezon City University students, faculty, and staff (`@qcu.edu.ph`, `YY-NNNN` ID format) browsing campus goods, placing orders, and tracking pickup or room-to-room delivery between classes.
- **Campus Sellers (3 Tiers):**
  - **Student Enterprise:** BS Entrepreneurship / OJT student startup teams operating booths.
  - **Recognized Organization:** Accredited QCU student councils, clubs, and academic societies selling org merchandise and event kits.
  - **Independent Seller:** Individual QCU students offering handmade goods, food, or freelance services.
- **Platform Administrators:** Campus reviewers governing 4-tier KYC/approvals (users, sellers, stores, products), biometric ID vs. selfie verification, disputes/complaints, demand metrics, duplicate checks, and audit logs.
- **Capstone Evaluators:** Faculty/panel reviewers inspecting the end-to-end 4-subsystem workflow.

## Product Purpose

BizzyQCU is an academic capstone and thesis showcase of a campus-exclusive e-commerce marketplace for Quezon City University (QCU). It exists to demonstrate a complete, end-to-end verified student commerce workflow spanning four integrated subsystems: (1) User Verification & Authentication, (2) Marketplace & Seller Portals, (3) Cart, Checkout, Payments, Orders & Messaging, and (4) Admin Governance.

## Positioning

Unlike general public marketplaces, BizzyQCU restricts participation to verified QCU community members through institutional `@qcu.edu.ph` email OTP, QCU ID + live selfie verification, WebAuthn passkeys, three QCU-specific seller tiers with endorsement checks, and campus-native fulfillment (Campus Pickup and Room-to-Room delivery).

## Operating Context

- **Showcase & Demonstration Context:** Built primarily as an academic capstone/thesis showcase demonstrating the full 4-subsystem workflow across Buyer, Seller, and Admin portals.
- **Mobile-First Campus Usage:** Frequently accessed on mobile phones by students between classes, alongside desktop views for seller management and admin governance.
- **Dual Theme Support:** Both light and dark themes (`bizzyqcu-theme`) must remain supported across all pages and portals.
- **Campus Transactions & Fulfillment:** Supports `PICKUP` and `ROOM_TO_ROOM` delivery methods, `CASH` and `GCASH_PAYMONGO` payment flows, per-order buyer–seller chat, and complaint/dispute tickets.

## Capabilities and Constraints

- **Subsystem 1 (Auth & KYC):** QCU ID + live selfie uploads, `@qcu.edu.ph` registration/login OTP, WebAuthn device passkeys, strict role-based portal separation (Buyer/Admin vs. Enterprise, Organization, and Independent Seller login cards), and account/seller verification status & resubmission.
- **Subsystem 2 (Marketplace & Seller Management):** Public marketplace & storefront pages (`/marketplace`, `/stores`, `/stores/:id`), product & inventory CRUD, seller analytics with date-range filtering and CSV export, and store settings with cooldown protections across three seller portal views (`/seller/enterprise`, `/seller/org`, `/seller/individual`).
- **Subsystem 3 (Orders, Cart, Payments & Messaging):** Shopping cart, checkout with PayMongo GCash redirect callbacks (`/checkout/success`, `/checkout/cancel`, `/payment/*`), order lifecycle transitions (`PENDING_PAYMENT` → `PENDING_CONFIRMATION` → `PREPARING` → `READY_FOR_PICKUP` / `OUT_FOR_DELIVERY` → `COMPLETED` / `CANCELLED`), notifications, and per-order messaging.
- **Subsystem 4 (Admin Governance):** 4-tier approval workflow (Users, Sellers, Stores, Products) with KYC photo inspection, complaints/support desk, analytics, demand tracking, duplicate checks, and audit logs.
- **Privacy & Regulatory Compliance:** Must reflect Philippine Data Privacy Act of 2012 (RA 10173) commitments for identity documents, selfies, and order records.
- **No Locked Visual Theme:** Beyond the BizzyQCU product identity and mandatory light/dark mode support, no specific palette or typography is locked as unchangeable if clarity or accessibility requires improvement.
- **Known Implementation Gaps:** Documented in `../docs/system-audit/GAP_ANALYSIS_REPORT.md`; copy and UI must reflect real implemented behavior and seeded academic showcase data accurately.

## Brand Commitments

- **Product Name:** BizzyQCU (Quezon City University campus marketplace).
- **Existing Copy & Assets:** Tagline `"Made by Students. Loved on Campus."` in `index.html` and public copy; existing brand marks (`public/logo.svg`, `public/logo-clear.png`, `public/favicon.svg`, `src/assets/bizzyqcu-logo.png`, `src/assets/verified-seal.png`).

## Evidence on Hand

- **Working Frontend & Backend Implementation:** `bizzyqcu-client` (React 18, Vite 6, React Router, Tailwind CSS) and `bizzyqcu-server` (Express 5, Prisma ORM, PostgreSQL schema in `../bizzyqcu-server/prisma/schema.prisma`).
- **Legal & Governance Copy:** RA 10173 Privacy Policy (`src/subsystems/auth/pages/PrivacyPolicy.jsx`, `src/subsystems/auth/components/PrivacyPolicyModal.jsx`) and EULA (`src/subsystems/auth/components/EulaModal.jsx`).
- **System Audit Documentation:** `../docs/system-audit/GAP_ANALYSIS_REPORT.md`, `../docs/system-audit/PRODUCTION_IMPROVEMENT_PLAN.md`, `../docs/system-audit/UNIFIED_TOAST_SPECIFICATION.md`.
- **Absences (Do Not Fabricate):** No external press coverage, live student testimonials, production transaction volume, or verified public adoption benchmarks exist. Never invent user reviews, revenue claims, or live campus adoption metrics.

## Product Principles

1. **Coherent 4-Subsystem Walkthrough:** Every screen across Buyer, Seller, and Admin views should reinforce a single connected workflow for capstone evaluators and users.
2. **Mobile-First Campus Ergonomics:** Core buyer discovery, cart, checkout, and order tracking flows must work effortlessly on narrow mobile screens (`390px`) between classes.
3. **Transparent Trust & RA 10173 Clarity:** KYC requirements, seller tier distinctions, payment methods, and verification states must be clear without exposing sensitive data unnecessarily.
4. **Honest Academic Showcase:** Ground every screen in real workflows, factual capabilities, and clearly bounded demo/seeded data rather than fabricated commercial claims.

## Accessibility & Inclusion

- **WCAG 2.1 AA Compliance:** All screens must meet WCAG 2.1 AA contrast ratios (at least `4.5:1` for normal text and `3:1` for large text and essential UI components) across both light and dark themes.
- **Keyboard, Focus & Mobile Usability:** All dialogs, modals, drawers, and navigation flows must support keyboard traversal, visible focus rings, semantic landmarks, and comfortable mobile tap targets.
