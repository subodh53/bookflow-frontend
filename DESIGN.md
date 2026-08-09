# Design — "The Appointment Ledger"

Source of truth for BookFlow's visual identity. If you change any token, typography, or layout convention, update this file and `src/index.css` **in the same change**. This document is maintained as the design evolves — keep it accurate, never stale.

## Design direction

Every appointment is a small promise. The product's world is the back office of a service business: the appointment book, the ledger, the day's receipts. The visual identity is built on that vernacular —

- **The ledger** is the dashboard: ruled paper, ink, and a seal for what's firm.
- **The ticket stub** is the booking flow: perforations, notches, and a stamped confirmation.

This gives the product one signature motif — the *ticket* — used in exactly one place (the public booking/checkout flow), while the dashboard stays quiet, disciplined, and ledger-like. Boldness is spent in one place, per the frontend-design skill: the booking flow is the memorable thing; everything else stays neutral.

## Color tokens

Named palette (defined in `src/index.css` `@theme`). Six named colors plus one accent; everything else is derived from them through semantic roles.

| Token | Hex | Use |
| --- | --- | --- |
| `paper` | `#f4f6fb` | Background — faint blue-grey, reads as ledger paper |
| `ink` | `#1b2a41` | Foreground, dark brand panels (auth side, booking header) |
| `line` | `#dde3ef` | Borders, hairlines, rules |
| `slate` | `#5b6b84` | Muted text, secondary info |
| `seal` | `#c8422e` | Primary action, "sealed" selected states, brand mark |
| `verde` | `#1f7a54` | Success / confirmed |
| `brass` | `#a06a12` | Incidental accent (awards, call-outs) |

Semantic roles map onto these: `background`→paper, `foreground`→ink, `primary`→seal, `destructive`→seal, `success`→verde, `border`/`input`→line, `muted-foreground`→slate, `ring`→`#d67b68` (lightened seal for focus rings). Cards and popovers are white (`#ffffff`).

**Rules**
- No hardcoded color values in components. Use `bg-paper`, `text-ink`, `border-line`, `text-muted-foreground`, etc., or semantic aliases (`bg-card`, `text-foreground`).
- The seal is used for the *selected/firm* state and primary CTA — never both on the same surface.
- Dark panels (ink background) use `text-paper` + `text-paper/50–80` for hierarchy, never grey.

## Typography

Three families, all self-hosted via Fontsource (no network dependency):

| Face | CSS var | Role |
| --- | --- | --- |
| Bricolage Grotesque Variable | `font-display` | Display — headings, titles, prices, business names. Bold, `tracking-tight`. |
| Manrope Variable | `font-sans` (default) | Body — text, inputs, nav. |
| IBM Plex Mono | `font-mono` | Utility — eyebrows, step rails, data, microcopy, labels. |

**Conventions**
- Eyebrow / kicker labels: `font-mono text-xs uppercase tracking-[0.22em] text-seal` (auth) or `text-muted-foreground` (dashboard). Used to start most screens ("Today's ledger", "Open the ledger", "Start your ledger").
- Step rails and microcopy: `font-mono text-[10px]–[11px] uppercase tracking-[0.14em]–[0.18em]`.
- Numeric/time data (durations, day numbers, counts): mono, e.g. `font-mono text-[10px]` badges.
- Headings: `font-display font-semibold/bold tracking-tight`. Section headings in the booking flow are `font-display text-sm font-semibold tracking-tight`.
- Watermark/footer lines ("Powered by BookFlow", "Appointments, made personal"): `font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground`.

## Radii & elevation

Small, ticket-stub radii — intentionally not the default 8px shadcn values:

- `--radius-sm 0.25rem`, `md 0.375rem`, `lg 0.625rem`, `xl 0.875rem`, `2xl 1.25rem`.
- Cards and inputs use `rounded-lg`–`rounded-xl`; chips/pills `rounded-full`.

Elevation (`src/index.css`):
- `--shadow-card` — resting cards.
- `--shadow-raised` — dropdowns, popovers, elevated panels.
- `--shadow-ticket` — the ticket/stub surfaces in the booking flow.

## Signature elements

Defined as utilities in `src/index.css`, applied as `className`.

### `ticket-perf`
Perforation dots (radial gradient grid). Used as a faint full-bleed texture on **dark ink panels only** — auth brand panel, public booking header, setup wizard — at `opacity-[0.06]`, as `aria-hidden`. Evokes the tear-off strip.

### `ticket-notch`
Semicircular notch cut out of the left edge (mask-based), the signature of the ticket stub. Currently defined and reserved for the booking/checkout stub surfaces; wire it in when the stub card lands. Keep it left-edge only so it doesn't fight the layout.

### `ledger-rule`
Ruled ledger paper — 24px repeating horizontal lines. Used sparingly on the auth brand panel (`h-24 max-w-sm opacity-40`) as a quiet nod to the appointment book.

## Layout patterns

- **Auth** (`AuthShell`): two-panel grid, `lg:grid-cols-[5fr_6fr]`. Left = ink brand panel (logo, headline, ledger-rule, feature chips). Right = paper form panel, centered `max-w-sm`. Mobile: logo top bar + centered form.
- **Dashboard** (`DashboardLayout`): fixed 240px left rail on `lg` (white card bg, active item `bg-secondary`), mobile sticky header with sheet nav. Sticky page header `h-14`, `bg-card/80 backdrop-blur`. Content: `mx-auto max-w-6xl px-4 py-6 lg:px-8 lg:py-8`.
- **Public booking** (`BookingPage`): ink brand strip (centered `max-w-2xl`) → single centered `max-w-2xl` column. Mobile-first: sticky bottom confirm bar (`sm:hidden`), desktop inline confirm card. Three-step rail (Service / Time / Details) with numbered mono circles, seal when done.
- **Setup wizard**: ink-tinted header + centered card flow, stepper (Hours → Publish). Default availability is Mon–Fri 09:00–17:00.
- **Selection states**: selected service/time/day = inverted `border-seal bg-seal text-paper`; unselected `border-border bg-card hover:border-seal hover:text-seal`. Unavailable slots: `text-muted-foreground/50 line-through cursor-not-allowed`.
- Empty states are invitations: dashed-border boxes ("No availability on this day. Try another day or week."), never bare.

## Copy voice

- Active voice, sentence case, plain verbs. Controls say exactly what happens: "Publish my page", "Book · $50", "Sign out". The same word appears in the button and the resulting toast.
- Errors don't apologize and are never vague: "Couldn't load available times." + a way forward. Loading states use `animate-spin` on the action icon and a verb ("Booking…", "Processing…").
- The ledger/ticket vocabulary stays consistent: "Open the ledger", "Today's ledger", "Start your ledger", "Powered by BookFlow".

## Component library

- shadcn/ui primitives (`src/components/ui/`, new-york style, lucide icons). Never hand-roll a Radix primitive — extend with `cn()` + `cva`.
- Custom utilities via `src/lib/cn` (`clsx` + `tailwind-merge`).
- Button variants: default = seal; `ghost` for icon/chrome buttons; `secondary` for subdued; `destructive` for sign out.
- Icons: lucide-react, `size-4`/`size-5`, `strokeWidth` default. Seal icon accent on light grey `bg-secondary` chips (e.g. `Banknote` in the confirm card).

## Motion & accessibility

- `tw-animate-css` is imported; animation is used sparingly (spinners, subtle transitions). `prefers-reduced-motion: reduce` globally short-circuits animation/transition/scroll (in `src/index.css`).
- Selection focus: `:focus-visible` ring uses `--color-ring` (lightened seal).
- All interactive surfaces are real buttons/links; selectable items use `aria-pressed`; step rails are `<ol>`; forms are `<form>` with labels; decorative textures are `aria-hidden`.

## Do / Don't

- **Do** reuse shadcn primitives, the named tokens, and the mono-eyebrow + display-heading pairing.
- **Do** keep the ticket motif out of the dashboard; the booking flow is its home.
- **Don't** introduce new named colors without adding them to `@theme` *and* this table.
- **Don't** add decorative borders/radii/hover states that fight the ledger's quiet, ruled aesthetic.
- **Don't** hardcode a color or radius value inline when a token exists.
- If a pattern in this document is no longer true, update the doc in the same commit — stale docs are worse than none.
