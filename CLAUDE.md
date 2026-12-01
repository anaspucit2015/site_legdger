# SiteLedger: working rules for Claude Code

SiteLedger is a construction invoice and bill management app used by a real client. Production holds real money data. Be careful, small and explicit.

## Project layout

- `backend/`: NestJS, Prisma, PostgreSQL on Neon. Deployed on Render (root directory `backend`).
- `frontend/`: Next.js, Tailwind, Redux Toolkit / RTK Query. Deployed on Vercel (root directory `frontend`).
- `mobile/`: Expo (React Native, TypeScript, expo-router), Android only. Built as an APK. Never deployed to Vercel or Render.
- `docs/`: documentation. Mobile progress is tracked in `docs/mobile/PROGRESS.md`.
- Real user roles: `admin`, `accountant`, `site_supervisor`, and the new `contractor`. A Vendor is a paid party, not a login role. A Contractor is a separate table (its own party record and login link), not a type on Vendor.

## How to think and work

1. **Think before coding.** State your assumptions. If a request can be read two ways, or conflicts with existing code, ask me instead of guessing.
2. **Keep it simple.** Write the minimum code that solves the task. No speculative features, no extra options, no abstractions used once.
3. **Make surgical changes.** Touch only what the task needs. Do not refactor, reformat or rename nearby code. If you see unrelated problems or dead code, mention them; do not fix them.
4. **Define how we know it works.** Turn each task into checks you can run (tests, build, lint, a query), run them, and show me the results. Do not say it is done without that.
5. **Stop and wait for review** at the end of each phase. Do not start the next phase on your own.

## Money and balance code is protected

Do not change the existing invoice, bill, vendor ledger (`VendorTransaction`), `BalanceService`, advance, payment or report logic unless I explicitly ask for that change. Contractor money flows use their own tables and code, copied from the existing patterns, never by branching the existing code.

## Database and migrations

- Migrations must be additive only. No drops, no renames, no type changes to existing columns, no data deletion.
- `backend/.env` points to my staging and local development Neon database. The real production database is a separate account. Never connect to, migrate or write to production. Never ask me for production credentials.
- Before writing to a database, confirm which one the connection string targets.
- A migration reaches staging and production only after I take a Neon backup branch. Tell me when a backup is needed.
- Rollout order for anything that changes the schema: migration, then data scripts, then verify, then deploy the code that uses it. Code that reads a new column must never run before its migration.

## Git rules

- Work on the branch I name (currently `feature/mobile`). Never commit to or push to `main`. Do not push unless I ask.
- One area per commit: `backend/`, `frontend/`, `mobile/` or `docs/`. Never mix areas in one commit, so backend commits can be cherry-picked to production on their own.
- Before committing, run `git status` and show me the files to be staged. Do not stage unrelated files: `next-env.d.ts`, `*.tsbuildinfo`, tsconfig changes, scratch notes.
- Do not add or change a `package.json`, workspace config or lock file at the repo root. Package files live only in `backend/`, `frontend/` and `mobile/`.
- Never commit secrets: `.env` files, tokens, passwords, API keys, connection strings. If a staged file contains any of these, stop and tell me.

## Security

- Enforce permissions and site-scoping on the server, not only in the app.
- Files (receipts, photos) go directly to R2 using presigned URLs. The R2 keys stay on the backend. Never put secrets in `frontend/` or `mobile/`.

## Progress tracking

- At the start of every session, read `docs/mobile/PROGRESS.md` first and continue from its "Next step" line instead of re-exploring the repo.
- At the end of every phase, update it: status, what was built, files and migrations added, tests and results, decisions and why, open items. Include that update in the phase's `docs/` commit.
- Never put secrets or real customer data in it.

## Project-specific rules for this task

- Site supervisors are assigned sites by admin or accountant (`UserSite`) and only see data for their assigned sites. Enforce this on all new endpoints. Do not change what supervisors see in existing invoice, bill, site or report screens until I say so.
- A supervisor may create a work request on behalf of a contractor. Record `selfApproved` when the creator and the approver are the same user.
- Contractor bills start pending until the client confirms otherwise.