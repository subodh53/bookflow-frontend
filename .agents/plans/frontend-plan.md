# BookFlow Frontend — Implementation Plan

> Frontend-specific extraction of the BookFlow MVP plan. Full context in `main-plan.md`.
> Stack: **React 19 + Vite + TypeScript (strict) + Tailwind + shadcn/ui + TanStack Query + React Router + React Hook Form + Zod**

---

## Phase 1: Foundation & Infrastructure

| Task | Details |
|------|---------|
| **Tailwind + shadcn/ui** | Install `tailwindcss`, `@tailwindcss/vite`, `class-variance-authority`, `clsx`, `tailwind-merge`. Run `npx shadcn@latest init`. Configure `components.json`. |
| **React Router v7** | Install `react-router`. Routes: `/login`, `/register`, `/dashboard/*`, `/booking/:slug` (public). |
| **TanStack Query v5** | Install `@tanstack/react-query`. `QueryClientProvider` + devtools in dev. |
| **API client** | `api/client.ts` with `fetch` + interceptors (auth, tenant headers, errors). Auto-refresh on 401. |
| **Auth context** | `AuthProvider` + `useAuth()`. Tokens in memory (not localStorage). Refresh flow. |
| **Forms** | `react-hook-form`, `@hookform/resolvers`, `zod`. Reusable `useForm` wrappers. |
| **Environment** | `.env.example` with `VITE_API_URL`, `VITE_STRIPE_PUBLISHABLE_KEY`. |

---

## Phase 2: Authentication Pages

- `/login` — email/password, "Forgot password" link.
- `/register` — business name, owner name, email, password, timezone.
- Protected route wrapper → redirect to `/login` if no session.
- Toast notifications for auth errors.

---

## Phase 3: Business Setup Wizard

Multi-step form after registration:
1. Business profile (name, contact, timezone, slug)
2. Services (add/edit/list)
3. Availability (weekly schedule)
4. Booking settings
5. Publish → public URL + QR code

- Each step saved via API; wizard resumable.

---

## Phase 4: Availability Builder

- Weekly calendar grid (Mon–Sun) with drag-to-create time blocks.
- Override modal: date, type (Holiday/Leave/Special/Closed), times.
- Visual preview of generated slots for next 2 weeks.

---

## Phase 5: Public Booking Page + Components

**Route:** `/booking/:slug` (public, no auth)

**Flow:**
1. Fetch business info + services (visible + active).
2. Service selector → fetch available slots.
3. Date picker (available dates highlighted).
4. Time slot grid (responsive).
5. Booking form (name, email, phone, notes) with Zod validation.
6. Stripe redirect (if payment required) — success/cancel pages.
7. Confirmation page + "Add to Calendar" (ICS download).

**Components:** service cards, date picker, time-slot grid, booking form, Stripe redirect handling, confirmation page.

---

## Phase 6: Appointment Management

- **Dashboard calendar** — month/week/day view (FullCalendar or custom).
- **Appointment list** — table with filters, actions (view, reschedule, cancel, complete, no-show).
- **Appointment detail modal** — full info, customer, payment, timeline.
- **Reschedule flow** — pick new date/time from available slots.
- **Customer list** — searchable, click → history modal.

---

## Phase 7: Notification Preferences

- Business settings: toggle channels per event type.
- Template preview (optional for MVP).

---

## Phase 8: Dashboard & Analytics

- **Overview cards**: today's count, revenue, conversion.
- **Calendar** — FullCalendar with appointment drag-reschedule (optional).
- **Charts** — Recharts for trends (bookings, revenue, no-show rate).
- **Export buttons** — CSV download.

---

## Phase 9: Super Admin Portal

- Separate layout at `/admin/*` (super admin role required).
- Business table with actions: view, disable, change plan.
- Metrics dashboard.

---

## Phase 10: Public Booking Polish

- QR code display (`qrcode.react`).
- SEO/meta tags on public booking page.
- Mobile-first responsive testing.

---

## Phase 11: Testing, Docs & Deployment

- **Unit tests**: hooks, utils, form validation.
- **E2E tests**: register → setup → book → pay → manage.
- **Docs**: README, env vars.
- **Deploy**: Dockerfile, CI (lint, typecheck, test, build).

---

## Frontend Dependencies

```
# Routing & State
react-router @tanstack/react-query

# Forms
react-hook-form @hookform/resolvers zod

# UI
tailwindcss @tailwindcss/vite class-variance-authority clsx tailwind-merge
lucide-react
@radix-ui/react-*  (via shadcn)
recharts
date-fns
@fullcalendar/react @fullcalendar/daygrid @fullcalendar/timegrid @fullcalendar/interaction

# Utils
qrcode.react
```

---

## AGENTS.md Updates Required (Frontend)

1. **UI Components**: shadcn/ui usage, `cn()` utility, variant patterns, compound components.
2. **Data Fetching**: TanStack Query keys as typed constants, `queryOptions` helper, optimistic updates.
3. **Routing**: Route config object, lazy loading, protected route HOC, public route HOC.
4. **Forms**: Zod schema co-location, `useForm` wrapper with default `mode: 'onBlur'`.
5. **Auth Flow**: Token refresh interceptor, `useAuth` hook, logout cleanup.
6. **Public Booking**: Separate layout (no auth), SEO meta tags, mobile-first breakpoints.
