# Laao — guide for coding agents

The build brief is `LAAO_SPEC.md`; its hard constraints override anything here.
At the start of every session read `docs/ARCHITECTURE.md` and `docs/PROGRESS.md`.

## Hard rules (short form of the brief)

- Build only the current phase. Anything else goes to `docs/BACKLOG.md`, not code.
- Secrets only from env vars. Never commit `.env*` except `.env.example` (names only).
- Every external service sits behind an interface in `src/server/providers/` with a mock. `*_PROVIDER=mock` is the default
  and the app must run end-to-end with zero paid accounts.
- Never store Aadhaar numbers or ID images; only status, verified name, provider ref, timestamp.
- Never expose phone/WhatsApp before both sides accept (contacts live in `profile_contacts`, RLS-gated).
- The platform never holds money; only the payment provider's hold/split features move it.
- Customs, duty, restricted items: database config with `source_url`, `effective_from`, `needs_verification`.
  Show "Not legal advice" wherever shown. Never invent legal facts: mark `needs_verification` and add to `docs/LEGAL_TODO.md`.
- TypeScript strict, no `any` in app code. Zod on every server input.
- Ask before: new paid service/SDK, stack change, deleting files not created this session, schema change after Phase 1
  approval (write a migration proposal first), touching a remote DB or deploying, relaxing any constraint.
- Commit locally after each completed item. Never push. Print `✅ [item] — [files]` after each.
- Same test failing after 3 fix attempts → stop and explain.

## Commands (fill in exact scripts in Phase 1)

```sh
pnpm install
pnpm supabase start          # local Postgres/Auth/Storage/Realtime/Inbucket (needs Docker)
pnpm db:reset                # supabase db reset: migrations + supabase/seed.sql
pnpm seed:sample             # one example trip and request, is_sample = true (never on a live database)
pnpm dev                     # Next.js on :3000
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm test:rls                # Vitest against local Supabase
pnpm e2e                     # Playwright at 390×844
pnpm db:types                # regenerate src/server/db/types.ts from local schema
```

## Conventions

- Next.js App Router, Server Components by default; Server Actions for mutations
  (`src/server/actions/*`: auth → zod parse → pure domain function → persist via SQL function).
- Domain logic is pure and lives in `src/server/{matching,deals,pricing,customs,trust,safety}`; no I/O there.
  Each exported rule has a `*.test.ts` next to it.
- Deal status changes only through `apply_deal_transition()`; `src/server/deals/machine.ts` is the source of truth and
  a test checks the SQL transition table matches it.
- Money: integer paise (`bigint`) / integer minor units + currency. Format with `src/lib/money.ts` (₹1,10,000).
- Calendar dates are IST `date`; use `src/lib/dates.ts` only. Display "12 Jan".
- Migrations: new file per change in `supabase/migrations/`; never edit an applied one. RLS enabled + forced on every table.
- Service-role client only in server code (`server-only` import). Never in a client bundle.
- UI strings only via next-intl (`messages/en.json`, `messages/hi.json`); no string literals in components.
- Components: shadcn primitives restyled to Laao tokens in `src/components/ui`; product components in `src/components/laao`.
  Tap targets ≥44 px, inputs 16 px, every empty state names the next action.
- Tests: Vitest unit next to code; RLS tests in `tests/rls`; Playwright in `tests/e2e` at 390×844.
- Lint/format: ESLint (next config) + Prettier.
