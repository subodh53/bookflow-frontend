# BookFlow MVP — Main Implementation Plan

> Consolidated from the MVP PRD (v1.0) and accepted architecture decisions.
> This is the canonical plan for the full-stack MVP. Frontend- and backend-specific plans are extracted in `frontend-plan.md` and `backend-plan.md`.

## Overview

Build a production-quality **multi-tenant B2B SaaS appointment platform**:

- **Backend**: NestJS 11 + TypeScript (strict) + PostgreSQL + Knex + Redis + BullMQ
- **Frontend**: React 19 + Vite + TypeScript + Tailwind + shadcn/ui + TanStack Query + React Router + React Hook Form + Zod
- **Auth**: JWT (access + refresh) in httpOnly cookies
- **Payments**: Stripe
- **Multi-tenancy**: Shared PostgreSQL, `tenant_id` on all tenant-owned tables, resolved from auth context

---

## Phase 1: Foundation & Infrastructure (Week 1–2)

### 1.1 Backend Infrastructure
| Task | Details |
|------|---------|
| **PostgreSQL + Knex setup** | Install `knex`, `pg`, `objection` (or raw Knex). Create `knexfile.ts` with migrations directory. Run initial migration for `tenants`, `users`, `businesses`. |
| **Redis + BullMQ** | Install `ioredis`, `bullmq`. Configure queue for notifications, analytics, webhook processing. |
| **Configuration** | Install `@nestjs/config`. Create `config/` with `database.ts`, `redis.ts`, `jwt.ts`, `stripe.ts`, `app.ts`. Validate with `class-validator`. |
| **Global validation pipe** | Enable `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })` in `main.ts`. |
| **Global exception filter** | Create `AllExceptionsFilter` for consistent error envelope: `{ success: false, error: { code, message, details? } }`. |
| **Swagger/OpenAPI** | Install `@nestjs/swagger`. Configure at `/api/docs` with security schemes (Bearer + cookie). |
| **Tenant context** | Create `TenantInterceptor` + `TenantGuard` that extracts `tenant_id` from JWT and attaches to request. All tenant modules use this. |
| **Database migrations** | Create migrations for: `tenants`, `businesses`, `users`, `roles`, `services`, `availabilities`, `availability_overrides`, `appointments`, `customers`, `payments`, `notifications`, `subscriptions`, `subscription_plans`, `audit_logs`. |

### 1.2 Frontend Infrastructure
| Task | Details |
|------|---------|
| **Tailwind + shadcn/ui** | Install `tailwindcss`, `@tailwindcss/vite`, `class-variance-authority`, `clsx`, `tailwind-merge`. Run `npx shadcn@latest init`. Configure `components.json`. |
| **React Router v7** | Install `react-router`. Set up routes: `/login`, `/register`, `/dashboard/*`, `/booking/:slug` (public). |
| **TanStack Query v5** | Install `@tanstack/react-query`. Create `QueryClientProvider` with devtools in dev. |
| **API client** | Create `api/client.ts` using `fetch` with interceptors for auth, tenant headers, error handling. Auto-refresh on 401. |
| **Auth context** | Create `AuthProvider` with `useAuth()` hook. Store tokens in memory (not localStorage). Handle refresh token flow. |
| **Form validation** | Install `react-hook-form`, `@hookform/resolvers`, `zod`. Create reusable `useForm` wrappers. |
| **Environment config** | `.env.example` with `VITE_API_URL`, `VITE_STRIPE_PUBLISHABLE_KEY`. |

---

## Phase 2: Authentication & Tenant Core (Week 2)

### 2.1 Auth Module (Backend)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/auth/register` | POST | Business owner registration → creates tenant + business + owner user |
| `/api/v1/auth/login` | POST | Returns access + refresh tokens (httpOnly cookies) |
| `/api/v1/auth/refresh` | POST | Rotates refresh token, issues new access token |
| `/api/v1/auth/logout` | POST | Clears cookies, invalidates refresh token |
| `/api/v1/auth/forgot-password` | POST | Sends reset email |
| `/api/v1/auth/reset-password` | POST | Validates token, updates password |

**Implementation:**
- `AuthModule` with `AuthController`, `AuthService`, `JwtStrategy`, `RefreshTokenStrategy`.
- Password hashing with `argon2` (install `@node-rs/argon2`).
- JWT: access 15min, refresh 7d. Secrets from config.
- Refresh tokens stored hashed in DB with `user_id`, `tenant_id`, `expires_at`, `revoked_at`.
- Rate limit: 5 req/min on login/register.

### 2.2 Super Admin Auth
- Separate guard/strategy for super admin (role check).
- Seeds: one super admin user on migration.

### 2.3 Frontend Auth Pages
- `/login` — email/password, "Forgot password" link.
- `/register` — business name, owner name, email, password, timezone.
- Protected route wrapper redirects to `/login` if no session.
- Toast notifications for auth errors.

---

## Phase 3: Business & Catalog Modules (Week 2–3)

### 3.1 Business Module (Backend)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/business/profile` | GET/PATCH | Business profile (name, contact, timezone, booking settings) |
| `/api/v1/business/settings` | GET/PATCH | Booking rules: min notice, max advance, slot interval, buffer defaults |
| `/api/v1/business/public/:slug` | GET | Public business info for booking page |

**Business settings (per PRD):**
- `timezone` (IANA)
- `slot_interval_minutes` (default 30)
- `min_notice_minutes` (default 60)
- `max_advance_days` (default 60)
- `default_buffer_minutes` (default 0)
- `require_payment_for_booking` (boolean)
- `booking_page_slug` (unique, generated from name)

### 3.2 Service/Catalog Module (Backend)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/services` | GET | List services (filter: active, visible) |
| `/api/v1/services` | POST | Create service |
| `/api/v1/services/:id` | GET/PATCH/DELETE | CRUD |
| `/api/v1/services/:id/activate` | PATCH | Toggle active |

**Service fields (per PRD):**
- `name`, `description`, `duration_minutes`, `price_cents`, `currency`
- `buffer_minutes` (override business default)
- `payment_policy`: `NONE` | `PARTIAL` | `FULL`
- `partial_payment_percentage` (if PARTIAL)
- `is_active`, `is_visible_on_booking_page`
- `sort_order`

### 3.3 Frontend: Business Setup Wizard
- Multi-step form after registration:
  1. Business profile (name, contact, timezone, slug)
  2. Services (add/edit/list)
  3. Availability (weekly schedule)
  4. Booking settings
  5. Publish → shows public URL + QR code
- Each step saved via API; wizard can be resumed.

---

## Phase 4: Availability Engine (Week 3)

### 4.1 Availability Module (Backend)
**Data model:**
- `availabilities` — recurring weekly: `day_of_week` (0–6), `start_time`, `end_time`, `is_active`
- `availability_overrides` — date-specific: `date`, `start_time`, `end_time`, `type` (HOLIDAY | LEAVE | SPECIAL_HOURS | CLOSED), `reason`

**Slot generation algorithm (server-side):**
1. Get recurring schedule for date range.
2. Apply overrides (override wins).
3. For each day, generate slots: `start_time` to `end_time` step `slot_interval`.
4. Filter out slots < `min_notice` from now, > `max_advance` from now.
5. For each slot, check existing appointments (confirmed) + buffer → available?
6. Return: `{ date, slots: [{ start, end, available }] }`.

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/availability/weekly` | GET/POST/PATCH/DELETE | Recurring schedule CRUD |
| `/api/v1/availability/overrides` | GET/POST/PATCH/DELETE | Date overrides CRUD |
| `/api/v1/availability/slots` | GET | Query: `service_id`, `start_date`, `end_date` → available slots |

**Business rules enforced:**
- Overlapping recurring entries not allowed for same day.
- Override date must be in future (or today).
- Slots respect service duration + buffer.

### 4.2 Frontend: Availability Builder
- Weekly calendar grid (Mon–Sun) with drag-to-create time blocks.
- Override modal: pick date, type (Holiday/Leave/Special/Closed), times.
- Visual preview of generated slots for next 2 weeks.

---

## Phase 5: Booking Engine (Week 3–4)

### 5.1 Public Booking Page (Frontend + Backend)
**Route:** `/booking/:slug` (public, no auth)

**Flow:**
1. `GET /api/v1/business/public/:slug` → business info, services (visible + active).
2. User selects service → `GET /api/v1/availability/slots?service_id=...&start_date=...&end_date=...`
3. User picks date → shows available time slots.
4. User picks slot → booking form (name, email, phone, notes).
5. Submit → `POST /api/v1/appointments` (public endpoint).
6. If payment required → redirect to Stripe Checkout Session.
7. On success → confirmation page with details + calendar download.

**Public appointment creation (Backend):**
- Endpoint: `POST /api/v1/public/appointments`
- Validates: service exists/active, slot available, booking rules.
- Creates `appointment` (status: `PENDING_PAYMENT` if payment required, else `CONFIRMED`).
- Creates `customer` (upsert by phone + tenant_id).
- Creates `payment` record (if applicable).
- Returns: `{ appointment_id, payment_url? }`.

### 5.2 Stripe Integration
- `PaymentModule` with `StripeService`.
- Webhook endpoint: `POST /api/v1/webhooks/stripe` (verify signature, idempotency).
- On `checkout.session.completed` → update payment + appointment to `CONFIRMED`.
- On failure/expired → appointment stays `PENDING_PAYMENT` (auto-cancel after 15min via job).

### 5.3 Frontend Booking Components
- Service selector cards.
- Date picker (calendar) with available dates highlighted.
- Time slot grid (responsive).
- Booking form with Zod validation.
- Stripe redirect handling (success/cancel pages).
- Confirmation page with "Add to Calendar" (ICS download).

---

## Phase 6: Appointment Management (Week 4)

### 6.1 Appointment Module (Backend)
**Lifecycle (per PRD):**
```
CONFIRMED → COMPLETED
       ├── CANCELLED
       └── NO_SHOW
```

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/appointments` | GET | List (pagination, filter: status, date_range, service, customer) |
| `/api/v1/appointments` | POST | Create manual appointment (business) |
| `/api/v1/appointments/:id` | GET | Details |
| `/api/v1/appointments/:id` | PATCH | Update (reschedule: new slot) |
| `/api/v1/appointments/:id/cancel` | POST | Cancel (business or customer) |
| `/api/v1/appointments/:id/complete` | POST | Mark completed |
| `/api/v1/appointments/:id/no-show` | POST | Mark no-show |
| `/api/v1/public/appointments/:id/cancel` | POST | Customer cancel (token-based) |

**Business rules:**
- No overlapping confirmed appointments (DB unique constraint + application check).
- Reschedule: validate new slot available, create new appointment, cancel old.
- Cancellation: create notification job, update status.
- Customer cancel: token in confirmation email (JWT with `appointment_id`, `type: cancel`).

### 6.2 Customer Module (Backend)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/customers` | GET | List (search: name, phone, email) |
| `/api/v1/customers/:id` | GET | Details + appointment history |
| `/api/v1/customers/:id` | PATCH | Update contact info |

- Customer created automatically on booking (upsert by phone + tenant_id).

### 6.3 Frontend: Appointment Management
- **Dashboard calendar** — month/week/day view (use `@fullcalendar/react` or custom).
- **Appointment list** — table with filters, actions (view, reschedule, cancel, complete, no-show).
- **Appointment detail modal** — full info, customer, payment, timeline.
- **Reschedule flow** — pick new date/time from available slots.
- **Customer list** — searchable, click → history modal.

---

## Phase 7: Payments & Notifications (Week 4–5)

### 7.1 Payment Module (Backend)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/payments` | GET | List (filter: status, appointment, date) |
| `/api/v1/payments/:id` | GET | Details |
| `/api/v1/payments/:id/refund` | POST | Process refund (Stripe) |

**Payment status flow:** `PENDING` → `PARTIALLY_PAID` → `PAID` → `REFUNDED`
- Partial payments tracked per appointment.

### 7.2 Notification Module (Backend)
**Queue-based (BullMQ):**
- Jobs: `send-booking-confirmation`, `send-cancellation`, `send-reminder`, `send-business-alert`.
- Processors call provider adapters: `EmailProvider`, `WhatsAppProvider`, `FCMProvider`.
- Templates stored in DB or code (handlebars/MJML for email).

**Events → Jobs:**
- Appointment created → `send-booking-confirmation` (customer) + `send-business-alert` (business).
- Appointment cancelled → `send-cancellation` (both).
- Appointment rescheduled → `send-rescheduling` (both).
- 24h before appointment → `send-reminder` (customer).
- Payment succeeded/failed/refunded → respective notifications.

**Channels per PRD:** Email (SendGrid/Resend), WhatsApp (Twilio/Meta), Push (FCM).
- MVP: Email + WhatsApp. Push deferred if time-constrained.

### 7.3 Frontend: Notification Preferences
- Business settings: toggle channels per event type.
- Template preview (optional for MVP).

---

## Phase 8: Dashboard & Analytics (Week 5)

### 8.1 Dashboard API (Backend)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/dashboard/overview` | GET | Today's appointments, upcoming, completed, cancelled, no-shows, revenue |
| `/api/v1/dashboard/calendar` | GET | Appointments for date range (for calendar view) |

### 8.2 Analytics Module (Backend)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/analytics/bookings` | GET | Total, confirmed, completed, cancelled, no-show (filter: date_range, service) |
| `/api/v1/analytics/revenue` | GET | Revenue, payment status breakdown |
| `/api/v1/analytics/trends` | GET | Booking trends (daily/weekly/monthly) |
| `/api/v1/analytics/export` | GET | CSV export (appointments, payments, customers) |

### 8.3 Frontend Dashboard
- **Overview cards**: Today's count, revenue, conversion.
- **Calendar** — FullCalendar with appointment drag-reschedule (optional).
- **Charts** — Recharts for trends (bookings, revenue, no-show rate).
- **Export buttons** — CSV download.

---

## Phase 9: Subscription & Super Admin (Week 5–6)

### 9.1 Subscription Module (Backend)
**Plans (seed data):**
- `FREE` / `STARTER` / `PRO` / `ENTERPRISE` — with limits (appointments/month, staff, locations).

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/subscription/plans` | GET | Public plan list |
| `/api/v1/subscription/current` | GET | Current business subscription |
| `/api/v1/subscription/upgrade` | POST | Create Stripe Checkout for plan change |
| `/api/v1/subscription/cancel` | POST | Cancel at period end |
| `/api/v1/subscription/webhook` | POST | Stripe subscription events |

**Stripe integration:**
- Subscription created on business registration (trial or free plan).
- Webhook handles: `invoice.payment_succeeded`, `invoice.payment_failed`, `customer.subscription.deleted`.
- Enforce limits via middleware/guards (e.g., appointment creation checks monthly quota).

### 9.2 Super Admin Module (Backend)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/admin/businesses` | GET | Paginated list (filter: status, plan, date) |
| `/api/v1/admin/businesses/:id` | GET/PATCH | View/update status, plan, disable |
| `/api/v1/admin/subscriptions` | GET | All subscriptions |
| `/api/v1/admin/metrics` | GET | Platform: total businesses, active, revenue, churn |

### 9.3 Frontend: Super Admin Portal
- Separate layout at `/admin/*` (super admin role required).
- Business table with actions: view, disable, change plan.
- Metrics dashboard.

---

## Phase 10: Public Booking Polish (Week 6)

- QR code generation (backend: `qrcode` library, returns SVG/PNG).
- SEO/meta tags on public booking page.
- Mobile-first responsive testing.
- Load testing slot generation.
- Edge cases: timezone handling, DST, leap years.

---

## Phase 11: Testing, Docs & Deployment Prep (Week 6–7)

### Testing
- **Backend unit tests**: Services (business logic), repositories (DB), guards.
- **Backend integration tests**: Auth flow, booking flow, appointment lifecycle, payment webhook.
- **Frontend unit tests**: Hooks, utils, form validation.
- **E2E tests**: Critical paths (register → setup → book → pay → manage).

### Documentation
- API docs via Swagger (already configured).
- README with setup, env vars, commands.
- Architecture decision records (ADRs) for key choices.

### Deployment Config
- Dockerfile for backend + frontend.
- `docker-compose.yml` for production (PostgreSQL, Redis, backend, frontend, nginx).
- GitHub Actions CI: lint, typecheck, test, build.
- Environment variable documentation.

---

## Dependency Summary (to install)

### Backend
```
# Core
@nestjs/config @nestjs/jwt @nestjs/passport @nestjs/throttler @nestjs/swagger
passport passport-jwt bcrypt argon2
knex pg objection  # or raw knex
ioredis bullmq
class-validator class-transformer

# Stripe
stripe @stripe/stripe-js

# Email/WhatsApp
@sendgrid/mail  # or resend
twilio          # for WhatsApp
firebase-admin  # for FCM (deferred)

# Utils
uuid date-fns tz-iana  # timezone handling
qrcode                 # QR codes
handlebars             # email templates
```

### Frontend
```
# Routing & State
react-router @tanstack/react-query

# Forms
react-hook-form @hookform/resolvers zod

# UI
tailwindcss @tailwindcss/vite class-variance-authority clsx tailwind-merge
lucide-react  # icons
@radix-ui/react-*  # primitives (via shadcn)
recharts         # charts
date-fns         # date formatting
@fullcalendar/react @fullcalendar/daygrid @fullcalendar/timegrid @fullcalendar/interaction  # calendar

# Utils
axios  # or fetch wrapper
qrcode.react  # QR display
```

---

## AGENTS.md Updates Summary

### Backend AGENTS.md — Add Sections
1. **Database & Migrations**: Knex migration patterns, naming conventions, rollback strategy.
2. **Multi-tenancy**: `TenantRepository` base class, `tenant_id` auto-filter, cross-tenant query prevention.
3. **Queue/Background Jobs**: BullMQ processor pattern, job naming, retry/backoff, dead letter handling.
4. **External Integrations**: Adapter pattern (EmailProvider, WhatsAppProvider, PaymentProvider), interface in `common/`, implementation in `integrations/`.
5. **Security Details**: Rate limit config, helmet, CORS, JWT cookie options (`httpOnly`, `secure`, `sameSite: 'lax'`).
6. **Testing**: `Test.createTestingModule` with mocked repositories, `jest-mock-extended` for mocks.

### Frontend AGENTS.md — Add Sections
1. **UI Components**: shadcn/ui usage, `cn()` utility, variant patterns, compound components.
2. **Data Fetching**: TanStack Query keys as typed constants, `queryOptions` helper, optimistic updates.
3. **Routing**: Route config object, lazy loading, protected route HOC, public route HOC.
4. **Forms**: Zod schema co-location, `useForm` wrapper with default `mode: 'onBlur'`.
5. **Auth Flow**: Token refresh interceptor, `useAuth` hook, logout cleanup.
6. **Public Booking**: Separate layout (no auth), SEO meta tags, mobile-first breakpoints.

---

## Milestone Checkpoints

| Milestone | Target | Verification |
|-----------|--------|--------------|
| **M1: Foundation** | End of Week 1 | `npm run build` + `npm run lint` + `npm test` pass both projects. DB migrations run. Auth register/login works. |
| **M2: Business + Catalog** | End of Week 2 | CRUD for business profile, services. API documented in Swagger. |
| **M3: Availability + Booking** | End of Week 4 | Public booking page loads, shows slots, creates appointment. Stripe test payment works. |
| **M4: Appointment Mgmt** | End of Week 5 | Business can view/reschedule/cancel/complete/no-show. Customer can cancel via email link. |
| **M5: Dashboard + Analytics** | End of Week 6 | Dashboard loads data, charts render, CSV exports work. |
| **M6: Subscription + Admin** | End of Week 6 | Plan upgrade/downgrade works. Super admin can view/disable businesses. |
| **M7: MVP Complete** | End of Week 7 | All success criteria from PRD §25 verified. E2E tests pass. |
