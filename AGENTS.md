# AGENTS.md — Frontend (React + Vite + TypeScript)

Guidelines for AI agents and contributors working in this repository. Follow these rules unless a task explicitly overrides them.

## Project overview

- React 19 SPA built with **Vite** and **TypeScript** (strict mode).
- Stack: **Tailwind CSS + shadcn/ui** for UI, **TanStack Query** for server state, **React Router** for routing, **React Hook Form + Zod** for forms, **Stripe** (Elements) for payments.
- Package manager: **npm**. Never introduce Yarn/pnpm/Bun lockfiles or configs.
- Entry point: `src/main.tsx` → `src/App.tsx`.
- See `.agents/plans/main-plan.md` and `.agents/plans/frontend-plan.md` for the MVP roadmap.

## Agent tooling (opencode)

- Project-scoped opencode config: `opencode.jsonc` (MCP servers + skills paths). Config loads at startup — restart opencode after changes.
- **MCP servers**: `playwright` (browser automation/testing) and `stitch` (`@google/stitch-mcp`, AI UI generation). Stitch requires `STITCH_API_KEY` in the environment before launching opencode; never hardcode it in config.
- **Skills**: installed by the `skills` CLI into `.agents/skills/` (registered via `skills.paths`). Currently available: `frontend-design`, `vercel-react-best-practices`.
- Skills are loaded on demand — load the relevant skill (`frontend-design` for UI/UX work, `vercel-react-best-practices` for React performance/patterns) before implementing matching work.

## Commands

| Task | Command |
| --- | --- |
| Install deps | `npm install` |
| Dev server | `npm run dev` |
| Type-check | `npm run build` (runs `tsc -b`) |
| Build | `npm run build` |
| Preview prod build | `npm run preview` |
| Lint | `npm run lint` (oxlint) |

Run **both** type-check and lint before considering work complete.

## Code style

- Follow the repository's existing style. No new formatting opinions.
- TypeScript is **strict** — no `any`, no implicit `any`, no unchecked casts. Use `unknown` + narrowing, or proper types.
- Prefer interfaces for object shapes; export them. Type everything (props, state, events, API responses).
- Functional components only; use React hooks (`useState`, `useEffect`, `useMemo`, etc.). No class components.
- Use React's recommended patterns: keys on list items, cleanup in effects, dependency arrays that are complete and correct.
- Keep components small and focused. Extract reusable logic into hooks (`src/hooks/`).

## Project structure

```
src/
  components/     # Reusable UI components (one component per file) — shadcn/ui in components/ui/
  components/ui/  # shadcn/ui primitives (generated)
  features/       # Feature-scoped code (component + query hooks + zod schema colocated)
  hooks/          # Cross-feature custom hooks
  lib/            # cn() utility, api client, queryClient
  pages/          # Route-level components
  providers/      # Auth, QueryClient, Router providers
  services/       # API/data-access layer (api client)
  types/          # Shared TypeScript types/interfaces
  utils/          # Pure helper functions
  assets/         # Static assets (images, fonts)
```

- One component per file, named after the file (PascalCase).
- Feature-scoped colocation: place feature-specific components, query hooks, and Zod schemas next to their feature in `features/`.

## UI components

- Use **shadcn/ui** primitives from `components/ui/` — build on them with `cn()` and `cva` variants; do not hand-roll Radix/shadcn primitives.
- Use the `cn()` utility (`clsx` + `tailwind-merge`) for all conditional classes.
- Prefer shadcn/ui patterns: Radix primitives, `cva` variants, consistent token usage. No hardcoded color values.
- Mobile-first; public booking page must be mobile-first (per PRD §15).

## Data fetching (TanStack Query)

- All server state via **TanStack Query**. Define query keys as typed constants per feature.
- API calls go through the `api` client in `lib/` — never call `fetch` directly from components.
- Centralize API base URL from environment config (`VITE_API_URL`), with a sensible dev fallback.
- Use `useMutation` for writes with `onSuccess` invalidation; use optimistic updates sparingly and only when safe to roll back.
- Validate and type API responses at the boundary.

## Routing

- **React Router**: central route config object; lazy-load route components (`React.lazy` / dynamic `import()`).
- Protected routes redirect to `/login` when unauthenticated; public booking routes (`/booking/:slug`) live in a separate no-auth layout.
- Super admin routes under `/admin/*` require the super admin role.

## Forms

- **React Hook Form + Zod**: schema co-located with the component/feature; resolve via `@hookform/resolvers/zod`.
- Default `mode: 'onBlur'` for validation UX; surfaces typed errors into form fields.
- Reusable form components (inputs, selects, date pickers) built on shadcn/ui.

## Auth flow

- Session managed by `AuthProvider` + `useAuth()`. Tokens are **httpOnly cookies** — never read/write tokens in JS storage.
- API client auto-refreshes on 401 (refresh endpoint) and retries once; on failure, log out and redirect.
- Logout must clear query cache and redirect to `/login`.

## Testing

- Write unit tests for pure utilities and hook behavior.
- Follow whatever test runner is configured; do not add a new one without discussion.
- Test what the code does, not how it is implemented.

## Quality bar

- No dead code, unused imports, or commented-out code.
- No `console.log` in production code paths — use a proper logger or remove.
- No hardcoded secrets, tokens, or API keys. Use environment variables (`import.meta.env.VITE_*`) with `.env.example` documented.
- No `any` — if a library type is missing, declare a minimal typed module in `src/types/`.
- Handle async errors explicitly (try/catch or `.catch`); never silently swallow errors.
- Respect accessibility: semantic HTML, labels for inputs, keyboard navigation.
- Keep bundle in mind — lazy-load routes and heavy dependencies with `React.lazy` / dynamic `import()`.

## Design system

- **`DESIGN.md` is the source of truth for the visual identity** ("The Appointment Ledger"). Always keep it in sync with the code.
- Any change to colors, typography, radii, elevation, layout conventions, or copy voice must update **both** the implementation (`src/index.css` tokens, components) **and** `DESIGN.md` in the same change. Never leave the doc stale.
- Follow the design system: named tokens from `src/index.css` `@theme`, shadcn/ui primitives, mono-eyebrow + display-heading pairing, and the ticket/ledger motif rules. No hardcoded colors or radius values in components.

## Git & commits

- Do not commit unless explicitly asked.
- Keep commits small and focused; write clear messages describing the change.
- Never commit lockfiles for a different package manager, `.env`, or build output.
