---
description: Testing conventions and requirements
globs: ["**/*.test.ts", "**/*.test.tsx", "**/*.spec.ts", "__tests__/**/*"]
---

# Testing

- Jest for unit/integration tests, Playwright for E2E
- Test files: `*.test.ts` co-located with source, or in `__tests__/`; E2E in `__tests__/e2e/`
- API tests: next to the route (`route.test.ts`) — test both success and error paths
- Full Jest suite: `npm test` — must pass before deploy
- Always test Prisma error codes: P2002 (unique constraint), P2025 (not found)
- Mock external services (Supabase Auth, OpenAI) but NOT the database for integration tests
- E2E tests use Playwright — `npm run test:e2e`
- Build verification: `npm run build` must succeed before any feature is considered complete
