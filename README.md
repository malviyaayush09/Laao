# Laao

Laao is a mobile-first web app that you can install on a phone (a PWA). It matches people flying into India with people who want something bought abroad. Phase 1 is the core marketplace. Payment happens in person at handover, and every external service is mocked.

The build brief is `LAAO_SPEC.md`. The design is in `docs/ARCHITECTURE.md` and the status is in `docs/PROGRESS.md`.

## 5-minute setup

You need **Node 20.9 or later**, **pnpm 10** and a **free Supabase project** used only for development. You don't need Docker: the local Supabase stack was swapped for a hosted dev project (see `docs/PROGRESS.md`).

1. **Install dependencies.**
   ```sh
   npm i -g pnpm@10     # skip if pnpm is already installed
   pnpm install
   ```

2. **Create a Supabase project.** Go to supabase.com, create a new project (region Mumbai), and save the database password.
   - Under Authentication → URL configuration, set Site URL to `http://localhost:3000`.

3. **Configure the environment.**
   ```sh
   cp .env.example .env.local
   ```
   Fill in these values:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Settings → API.
   - `SUPABASE_SERVICE_ROLE_KEY`: Settings → API. This key is server-only; never expose it to the browser.
   - `SUPABASE_DB_URL`: Connect → Session pooler URI, with your password filled in.
   - `LAAO_DEV_PROJECT_REF`: the `xxxx` in `https://xxxx.supabase.co`. Scripts refuse to touch any other remote database.
   - `CRON_SECRET` and `HANDOVER_CODE_SECRET`: generate each one with
     `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

4. **Create the schema and reference data.**
   ```sh
   pnpm db:push         # applies supabase/migrations/* and supabase/seed.sql
   pnpm seed:sample     # optional: one example trip and one example request, marked SAMPLE
   ```

5. **Run the app.**
   ```sh
   pnpm dev             # http://localhost:3000
   pnpm cron rematch    # in a second terminal: computes matches for the sample data
   ```

**Signing in locally.** Enter any email and press *Send code*. No email is actually sent: the mock email provider writes the code to the `dev_outbox` table and also prints it in the terminal running `pnpm dev`. Phone OTP is switched off until an SMS provider is configured (`NEXT_PUBLIC_AUTH_PHONE_ENABLED`).

**Making yourself an admin.** In the Supabase SQL editor, run:
```sql
insert into user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'you@example.com';
```

## Commands

| Command | What it does |
|---|---|
| `pnpm dev` / `pnpm build` / `pnpm start` | Next.js dev server, production build, production server |
| `pnpm lint && pnpm typecheck && pnpm test` | ESLint, `tsc --noEmit`, and the Vitest unit tests (domain rules, i18n catalogues, SQL/TypeScript parity) |
| `pnpm test:rls` | RLS tests against the dev project, using real user tokens |
| `pnpm e2e` | Playwright end-to-end test of a full deal at 390×844. It runs against `pnpm start`, so run `pnpm build` first |
| `pnpm db:check` | Applies the migrations to an in-memory Postgres (PGlite) and regenerates `src/server/db/types.ts`. No network needed |
| `pnpm db:push` / `pnpm db:reset` / `pnpm db:types` | Apply pending migrations and the seed / wipe and re-apply (asks you to confirm) / regenerate types from the live schema |
| `pnpm seed:sample [--clear]` | Add or remove the SAMPLE data |
| `pnpm practice [--clear]` | Practice partner: "Priya" answers you so one person can walk a deal from start to finish, as traveller or as shopper. Needs a USA to Bengaluru trip; for pickups, join her circle with the link it prints |
| `pnpm cron [job…]` | Run the scheduled jobs against the running app: `sweep-deals`, `purchase-reminders`, `rematch`, `saved-searches`, `fx-refresh` |

## Going live

Laao runs on Cloudflare Workers. The steps are in [`docs/GO-LIVE.md`](docs/GO-LIVE.md).

| Command | What it does |
|---|---|
| `pnpm build:vinext && pnpm start:vinext` | Run the app locally on Cloudflare's runtime |
| `pnpm live:check` | Check `.env.live.local` is complete and safe |
| `pnpm live:db` | Create or update the live database. It can't be reset, and never gets sample data |
| `pnpm live:deploy` | Build, check nothing from the practice project is inside, and publish |

## Layout

```
messages/            en.json, hi.json (next-intl)
supabase/            migrations/ (RLS on every table), seed.sql (reference data)
scripts/             db.ts, check-migrations.ts, seed-sample.ts, run-cron.ts, make-icons.ts
src/app/[locale]/    pages: (auth), (app) tab shell, admin, legal
src/server/          actions/ (Server Actions), pure domain rules (matching, deals, pricing, customs, trust, safety),
                     providers/ (interfaces + mocks), notifications/, jobs/, db/
tests/               rls/ (Vitest against Supabase), e2e/ (Playwright), unit/
```

## Rules this codebase keeps

- **Mocks by default.** Every external service sits behind `src/server/providers/`, and mock is the default. The app runs end to end with no paid accounts.
- **Server-only writes.** Status changes, money-relevant rows and messages are written only by server code using the service role, after zod validation. Clients read through RLS.
- **Deal status changes in one place.** Only `apply_deal_transition()` changes a deal's status. It writes an append-only `deal_events` row in the same transaction. A unit test checks the SQL transition table matches `src/server/deals/machine.ts`.
- **Hidden contacts.** Contact details live in `profile_contacts` and stay hidden by RLS until both sides accept a deal.
- **No stored ID data.** Aadhaar numbers and ID images are never stored.
- **Customs data in the database.** Customs allowances, duty rates and restricted items live in tables with `source_url`, `effective_from` and `needs_verification`. The UI marks them "Not legal advice". Open items are listed in `docs/LEGAL_TODO.md`.
