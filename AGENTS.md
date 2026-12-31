# AGENTS.md

Guidance for coding agents. This is the single source of truth: `CLAUDE.md` only imports it. Maintainer-only notes live in `AGENTS.local.md` (gitignored); read it if it exists.

> **This repository is public.** Never commit secrets, personal data, private IPs, project IDs or local paths. Never read or print real `.env*` files; the `*.example` ones are fine.

## Project

**inmogrid.cl** is an open platform for Chilean real estate professionals: a forum (the home page), blog, map of property transactions, free online appraisal and a directory of professionals and registries (CBR).

**Stack**: Next.js 15 (App Router) · React 19 · TypeScript strict · Prisma 6 · Supabase (PostgreSQL + Auth) · Tailwind CSS · Vercel

**Status**: in production, maintained by one person. Priorities and open work are in `docs/ROADMAP.md`. Design decisions are in `docs/adr/`.

## Code Map

```
src/app/(public)/       pages: foro, blog, referenciales, tasacion, directorio, perfil, cuenta, admin…
src/app/api/            route handlers
src/app/auth/           login, OAuth callback, sign-out
src/features/<name>/    domain code: components, hooks, lib, types
src/shared/             cross-feature components, hooks, lib, constants
prisma/schema.prisma    models of the app's own tables
scripts/sql/            schema changes, applied by hand
```

`@/` maps to `src/`. The old `/dashboard/*` URLs only exist as redirects in `next.config.js`; do not add routes there. Code style, API and testing rules are in `.claude/rules/`.

## Commands

```bash
npm run dev              # Next.js with Turbopack
npm run build            # prisma generate + next build
npm run lint             # ESLint
npx tsc --noEmit         # types
npm test                 # Jest
npm run test:e2e         # Playwright
npm run prisma:generate  # regenerate the Prisma client
npm run api:health       # GET /api/public/health on localhost:3000
```

CI runs types, lint and Jest on every push and pull request. Pushing to `main` deploys to production.

## Data

One Supabase database, two access paths (ADR-005):

| Data | Client | Access |
|---|---|---|
| App tables (`public` schema) | Prisma | Read/write |
| `referenciales` and `conservadores` (`neon_mirror` schema) | postgres.js, raw SQL | **Read-only** |

- `neon_mirror` is a copy restored daily from the upstream Neon database. The app never queries Neon. Its schema belongs to an external ingestion pipeline, so it is not in `prisma/schema.prisma`.
- All SQL on `neon_mirror` lives in `src/shared/lib/queries/referenciales.ts`. The connection is in `src/shared/lib/neon.ts`.
- User contributions go to the `contributions` table, then admin review, then the external pipeline. Never write to `referenciales`.
- The public map reads `.pmtiles` published by sig.gabrielpantoja.cl (`src/features/referenciales/lib/tiles/`). The JSON API is the fallback.

### Database Notes

- **The database is shared with sig.gabrielpantoja.cl.** Do not run `prisma migrate`, `prisma db pull`, `npm run prisma:push` or `npm run prisma:reset`: they could drop tables Prisma does not know about.
- To change the schema: edit `prisma/schema.prisma` → `npm run prisma:generate` → write idempotent SQL in `scripts/sql/YYYY-MM-DD-<description>.sql` → the maintainer applies it in the Supabase SQL Editor. Confirm it was applied **before** merging; otherwise production returns 500.
- New tables need RLS in the same SQL file.
- The user model is `Profile` (table `profiles`), not `User`. `Profile.id` is the `auth.users` UUID. Fields are camelCase in Prisma and snake_case in the database (`@map`).

### Referenciales rules

- `monto` is a BigInt: cast it to text in SQL and return it as a **String**, never a `Number`.
- Coordinates: `COALESCE(ST_Y(geom), lat)` and `COALESCE(ST_X(geom), lng)`.
- The registry name comes from `LEFT JOIN neon_mirror.conservadores c ON r."conservadorId" = c.id`. There is no `referenciales.cbr` column.
- Surfaces are `superficieTerreno` and `superficieConstruida`, plus `destino` (1-letter SII code). All three can be null; missing data is not an error. Do not use the deprecated `superficie` column.
- Helpers in `src/features/referenciales/lib/`: `destinoLabel` (`destino.ts`), `getSuperficieRelevante` and `valorUnitario` (`superficie.ts`), `detectSuspicious` (`flags.ts`), `maskName` and `maskObservaciones` (`mask.ts`).
- `comprador`, `vendedor` and `observaciones` are personal data. They leave the query module only with `includePII: true`, and must be masked **on the server** for non-admins. Public endpoints never return them, nor any RUT.

## Auth and Roles

Supabase Auth with Google OAuth only. `src/app/auth/callback/route.ts` creates the `profiles` row on first login.

```typescript
// Server components and route handlers
import {
  getUser, getProfile, requireAuth, requireAdmin, requireProfessionalProfile, isAdminRole,
} from '@/shared/lib/supabase/auth'

// Client components
import { useAuth } from '@/shared/hooks/useAuth'
```

- Pages use the `require*` helpers, which redirect. Route handlers use `getUser()` and return 401 or 403.
- Each page and handler checks its own access. `src/middleware.ts` only refreshes the session: it runs on the edge without Prisma, and `PROTECTED_PATHS` is empty on purpose.
- Check admins with `isAdminRole(role)`. Do not compare role strings.

| Role | Forum | Blog (write) | `/referenciales/tabla` |
|---|:---:|:---:|:---:|
| anonymous | read | ❌ | ❌ |
| `user` | ✅ | ❌ | needs `profession` set |
| `admin`, `superadmin` | ✅ | ✅ | needs `profession` set |

Roles are changed by hand in the Supabase SQL Editor: `UPDATE profiles SET role = 'admin' WHERE username = '<username>';`

## API

| Prefix | Access |
|---|---|
| `/api/v1/*` | Public: referenciales and appraisal. CORS `*`, rate-limited if Upstash is configured |
| `/api/public/*` | Public: posts, threads, profiles, UF, poll, health |
| Other `/api/*` | Each handler requires a session, except `health`, `og/*` and `revalidate` (uses a secret) |

Validate input with Zod. Prisma errors: P2002 → 409, P2025 → 404. Details in `.claude/rules/api-conventions.md`.

## Environment Variables

Copy `.env.example` to `.env.local`. When the code starts reading a new variable, add it here and to `.env.example`.

- **Required**: `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- **Optional**: `REFERENCIALES_DATABASE_URL` (falls back to `DATABASE_URL`), `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (rate limiting), `API_V1_KEYS`, `REVALIDATE_SECRET`, `POLL_IP_SALT`, `N8N_LOGIN_WEBHOOK_URL`, `CLOUDFLARE_ACCOUNT_ID` and `R2_*` (blog images), `NEXT_PUBLIC_*` for analytics, tiles and images.
- `GEMINI_API_KEY` is only for Sofia, the RAG chatbot disabled since April 2026 (ADR-006). Its routes are in `_sofia-disabled/` folders.

## Domain

- **ROL**: property ID, `block-lot`. Contributions accept `/^\d{1,5}-\d{1,4}$/`; `flags.ts` marks anything other than `/^\d{5}-\d{4}$/` as suspicious.
- **CBR**: Conservador de Bienes Raíces, the property registry. **Tasación**: appraisal. **Peritaje**: court expert appraisal.
- Chile's bounds: lat -56.0 to -17.5, lng -76.0 to -66.0.

## Specialized Agents

Defined in `.claude/agents/` and mirrored in `.codex/agents/`; skills are in `.claude/skills/` and `.agents/skills/`. Edit both copies together.

| Agent | Owns |
|---|---|
| `database-manager` | Prisma schema, `scripts/sql/`, RLS, queries |
| `data-ingestion` | Contribution validation, Zod schemas, PII masking |
| `frontend-engineer` | Pages, components, hooks |
| `infrastructure` | Vercel, environment variables, DNS, Supabase settings |
| `security-auditor` | Read-only audit; runs last on schema, route, auth, PII or env changes |
