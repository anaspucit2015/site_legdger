# SiteLedger Mobile App — Progress

> Read this file first at the start of every new session or after any context reset.
> Continue from the "Next step" line below instead of re-exploring the repo.

## Next step

Phases 1, 2, and 3 (contractor screens: Work Done / Demand / GRN forms, My Requests list, edit/cancel/resubmit) are all **committed** to `feature/mobile`, migration applied, hands-on tested by you on a device. While testing, you also flagged the mobile app's colors not matching the web app and the bottom tab bar having no icons — fixed and committed (`c938d1c`): a `Brand` constants object in `mobile/src/constants/theme.ts` now mirrors `frontend/app/globals.css`'s palette exactly, and both tab bars (contractor and supervisor) have `@expo/vector-icons` icons with brand-colored tints. **Not pushed, not deployed.**

**Start here next session: Phase 4** (supervisor screens) — pending list filtered by site and type, detail view with the contractor's submitted values and photos, inspection notes + photos, Approve / Modify-and-approve / Reject (reason required), using the Phase 1 endpoints (`/work-done-requests/:id/approve`, `/modify-approve`, `/reject`, and the equivalent approve/reject on Demand Request and GRN — no modify on those two, per the confirmed flow). The supervisor currently has only the Phase 2 placeholder ("Pending" tab, no list, no actions).

Open item, not blocking Phase 4:
1. `ContractorBill`'s starting status for Phase 6 — still needs your confirmation with the client.

Note: `feature/mobile` also has `main` merged into it (2026-12-02, via `git pull origin main`), which brought in a new root `CLAUDE.md` (working rules for Claude Code) — unrelated to the mobile work, nothing to act on here.

Commit scoping, effective 2026-12-01: every commit stays within exactly one of `backend/`, `frontend/`, `mobile/`, or `docs/` — never mixed. No root-level `package.json`/workspace/lock file is added or changed.

## Decision (finalized 2026-11-30) — Option B, fully separate Contractor flow

- **Separate `Contractor` table** (not a `type` field on `Vendor`). `Vendor`, `VendorTransaction`, `Bill`, `BalanceService`, and all existing report code are **untouched** — no new FK on `Bill`, no branching added to any existing service.
- New, separate tables: `Contractor`, `ContractorTransaction`, `ContractorBill` (+ its line items, mirroring `Bill`'s shape). New endpoints and new web screens for contractor balance, payment and reports — **copying** the existing vendor patterns as new code, not sharing/branching the existing services.
- Login link: nullable unique `User.contractorId`. `Contractor` + `User` are created **together in one transaction** via a new `POST /contractors` (admin-only). The existing `POST /users` must explicitly **reject `role: contractor`** so a contractor login can't be created without its party record.
- Site assignment: ~~the `UserSite` join table is for **contractors only**~~ — **superseded, see "Client update 2026-11-30" below: `UserSite` now applies to supervisors too, and assignment is mandatory for them.**
- Photos as `String[]` columns and the audit-trail history table (`WorkDoneRequestChange`, shaped like `TaskRateHistory`) — both confirmed, unchanged from the earlier proposal.
- Generated contractor bill status: proposed `pending` (matching the existing non-admin bill-creation default), but **this is provisional — client has not yet confirmed it**, and `ContractorBill` is a new model so there's no existing rule it's literally inheriting. Do not finalize this without an explicit answer.

## Client update (2026-11-30) — supervisor site-scoping is mandatory, not deferred

- **Reverses the item above.** `site_supervisor` MUST be assigned sites by `admin` or `accountant` (both roles can make the assignment), and a supervisor only sees data for their assigned sites. `UserSite` now applies to **both** contractors and supervisors — one shared table, same as originally proposed in Step 0 before the Option B decision narrowed it to contractors only.
- **Scope of enforcement right now:** site-scoping is enforced on **all new endpoints only** — Work Done Requests, Demand Requests, GRNs, and (supervisor-facing) Contractor Bill views. Existing `invoice`, `bill`, `site`, and report endpoints/screens are **left exactly as they are today** — the client will confirm that broader scope separately. Do not touch them.
- **Site assignment endpoint** is guarded to `admin` and `accountant` (not admin-only).
- **New requirement — backfill before enforcement goes live:** before the site-scoped endpoints are enabled anywhere beyond local dev, every existing `site_supervisor` user needs at least one `UserSite` row, or they lose access to the new flow the moment it ships. A seed/admin script must assign existing supervisors to sites first. See rollout order below.
- **New requirement — supervisor can create a Work Done Request on behalf of a contractor:** `createdById` = the supervisor's user, with an explicit `contractorId` FK on `WorkDoneRequest` (separate from `createdById`) identifying whose bill this becomes — needed because `createdById` can no longer be assumed to be the contractor. **Shared-site rule (client decision 2026-11-30):** the request's `siteId` must be assigned (via `UserSite`) to **both** the creating supervisor and the chosen contractor — not merely "a site the supervisor happens to have," the specific site of the request. The supervisor can then approve their own request and the bill generates as usual. Record this case explicitly: a new `selfApproved Boolean` field on `WorkDoneRequest`, set by the service when `createdById === reviewedById` at approval time (not client-supplied), so admin/accountant lists can filter/highlight it. This on-behalf-of pattern applies to Work Done Requests only, per the client's wording — Demand/GRN creation stays contractor-only unless told otherwise.

### Rollout order (so no supervisor loses access in production)
1. Apply the additive migration locally (new tables, `UserSite`, `Role.contractor`, etc.) — no behavior change yet, nothing enforces anything.
2. Write an idempotent backfill script that assigns every existing `site_supervisor` to every existing `Site` (the safe broad default, since no per-supervisor site list exists yet to narrow it). **Client-confirmed 2026-11-30:** this default is approved, and the script is a **one-time, manually-run** script only — it must never run automatically, and never re-runs itself against newly-created sites after the fact. New sites get assigned manually afterward via the site-assignment endpoint.
3. Build the new endpoints (work requests, demands, GRNs) with site-scoping **enforced from day one** — safe to do, since nothing existing depends on them being unscoped. (`ContractorBill` moved to Phase 6 — see below — so it isn't part of this enforcement yet.)
4. Build the site-assignment management endpoint (`admin`/`accountant`-guarded) so assignments can be edited going forward, including for any supervisor added after the backfill.
5. For staging/production (not part of Phase 1 — Phase 1 is local-dev only): client takes a Neon backup branch first (existing working rule) → apply the migration → run the backfill script once → verify a count query shows zero supervisors with no site assignment → only then deploy/enable the new endpoints. Existing invoice/bill/site/report endpoints are not touched by any of this, so there is no "flip a switch and something existing breaks" moment — the only risk the backfill guards against is a supervisor hitting the new mobile flow before being assigned anywhere.

## How to run things locally

- Backend: `cd backend && npm install && npm run start:dev` (reads `backend/.env` — `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `PORT`, R2 upload vars). No new environment variables were introduced in Phase 1.
- Backend tests: `cd backend && npm test` (unit tests, mocked Prisma — no test database needed). Build: `npm run build`.
- Prisma migrations: `npx prisma migrate deploy` (this checkout's non-interactive terminal can't use `migrate dev`; `migrate diff` + a hand-placed migration file + `migrate deploy` was used instead for Phase 1 — see the Phase 1 log entry).
- Supervisor site-assignment backfill (one-time, manual, run once per environment before enabling the new endpoints there): `cd backend && npx ts-node prisma/backfill-supervisor-sites.ts`.
- Mobile app: `cd mobile && npm install && cp .env.example .env.local` (edit `EXPO_PUBLIC_API_URL` per the comments in `.env.example`), then `npx expo start`. Android emulator or Expo Go — see `mobile/README.md`.
- Mobile app checks: `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor`.
- Environment variables the mobile app needs (names only): `EXPO_PUBLIC_API_URL` — the backend base URL. Not secret (no values needed here either way).

## Confirmed flow (short)

- **Roles:** `contractor` is a new login role. A contractor is also a paid party (balance + payments), working like a vendor.
- **Contractor work:** contractor submits a Work Done Request (quantity, rate, amount, photos) → site_supervisor inspects and approves / rejects (reason required) / modifies (quantity, rate, or amount) with inspection notes and photos, keeping both original and approved values plus a change audit trail → on approval, the contractor's bill is generated automatically through the existing bill rules and vendor-style balance. Admin only reviews; Accountant/Admin keep existing bill permissions.
- **Goods:** contractor creates a Demand Request (item lines, optional vendor) → supervisor approves/rejects → contractor creates a GRN (received item lines, photos, optional link to an approved Demand) → supervisor approves/rejects → the vendor's bill follows the existing, unchanged bill flow.
- **Scope:** mobile covers only this flow (requests, approvals). Payments, reports and balances stay on the web. Android only, via Expo.
- **Do NOT change:** existing invoice, bill, vendor ledger, BalanceService, advance, payment, report logic, or the existing vendor bill flow. Only additive changes.

## What goes to production

- **Backend phases** (`backend/`) go to production — deployed on **Render**.
- **Web admin screens** (`frontend/`, including the new Phase 5 admin/accountant screens) go to production — deployed on **Vercel**.
- **`mobile/`** is an **Android APK** (Phase 8, EAS build) — it is **not deployed** to Render/Vercel or any app store in this plan; it's distributed as a build artifact installed directly on devices.

## Phase status

| Phase | What | Status |
|---|---|---|
| 0 | Read-only exploration and written plan. No code. | DONE — approved |
| 1 | Backend: `contractor` role, site assignment, party link, Work Done / Demand / GRN requests, approve, modify, reject | DONE — awaiting review |
| 2 | Expo app scaffold in `mobile/`: login, role-based navigation, API client | DONE — awaiting review |
| 3 | Contractor screens: three forms with photos, my requests with status, resubmit | DONE — awaiting review |
| 4 | Supervisor screens: pending list, inspection notes and photos, approve / modify / reject | NOT STARTED |
| 5 | Web (admin/accountant): create contractor, assign sites to supervisors and contractors, list requests — added 2026-12-01 | NOT STARTED |
| 6 | Auto-generated contractor bill on approved work, balance and payments through the existing vendor ledger, web screens for contractors | NOT STARTED |
| 7 | Offline support for the forms | NOT STARTED |
| 8 | Android build (EAS APK) and distribution | NOT STARTED |

## Phase log

### Phase 0 — DONE (2026-11-27), awaiting client approval

- Branch `feature/mobile` created from local `main` (`ee41a0d`, matches last-known `origin/main`; a live `git fetch` timed out at creation time, so this should be double-checked against origin before anything is pushed or merged).
- This file created.
- Read-only exploration completed across four areas (findings below), plan for Phases 1-6 written. **No code written yet — stopped here for approval, per the working rules.**

#### 1. Roles & auth today

- `Role` enum: `admin | site_supervisor | accountant` (`backend/prisma/schema.prisma:10-14`). No `contractor` value yet.
- JWT payload: `{ sub, email, role }` (`backend/src/auth/auth.service.ts:14-29`) — no site info in the token.
- Role guard: `@Roles(...)` decorator + `RolesGuard` (`backend/src/common/guards/roles.guard.ts`) does a flat `requiredRoles.includes(user.role)` check — nothing site-aware.
- **Site-scoping does not exist today.** The `Site` model has no relation to `User` at all (`backend/prisma/schema.prisma:80-93`) — only `invoices`/`bills`. A `site_supervisor` currently has no DB-level restriction to specific sites.
- No many-to-many pattern exists anywhere in the schema to copy — a site-assignment join table is new ground, not an adaptation.

#### 2. Uploads / photos today

- Presigned-upload flow uses Cloudflare R2 (S3-compatible), one endpoint `POST /uploads/presigned-url` (`backend/src/uploads/uploads.controller.ts:13-16`, `uploads.service.ts:38-56`). Request `{fileName, fileType}` (jpeg/png/webp only), response `{presignedUrl, objectUrl}`. Client PUTs bytes directly to `presignedUrl`, then stores `objectUrl` on the target entity. Open to **any authenticated role** (no role guard on the upload endpoint itself).
- Existing attachment pattern is a **single** `attachmentUrl String?` column on Invoice/Bill — no multi-photo precedent anywhere.
- **Decision needed for Work Done/Demand/GRN, which each need several photos:** simplest additive option is a `String[]` column per photo purpose (e.g. `photoUrls`, `inspectionPhotoUrls`) rather than a new attachments table. Recommended — no new table, fits Prisma natively, matches "additive only."

#### 3. Module / code conventions today

- Flat per-module layout, no subfolders: `controller.ts` / `service.ts` / `module.ts` / one `dto.ts` file per module (e.g. `backend/src/bills/`). DTOs use `class-validator` decorators; enums-as-choices often use `@IsIn([...])` against a literal array rather than a TS enum.
- Status pattern to reuse: `InvoiceStatus` enum (`pending | approved | rejected | voided`, lowercase) shared by `Invoice` and `Bill` (`backend/prisma/schema.prisma:16-21`) — exact template for the new request statuses.
- **No existing audit-trail / "who changed what" pattern.** Closest analog: a separate `TaskRateHistory` table (`taskId, oldRate, newRate, changedBy, changedAt`). Recommended shape for the Work Done modify-audit requirement: a small `WorkDoneRequestChange` history table following that same shape (`field, oldValue, newValue, changedBy, changedAt`), rather than inventing a JSON-diff format.
- **No real Jest tests exist anywhere in the backend** (only Nest's generated boilerplate `app.controller.spec.ts`). The new tests (permissions, status transitions, audit trail, bill-once) will establish the convention, not follow one.
- Best files to copy the request/approve/reject/modify pattern from: `backend/src/bills/bills.controller.ts` and `bills.dto.ts`.

#### 4. Vendor model & bill flow today

- `Vendor` (`backend/prisma/schema.prisma:55-78`) is a thin, generic "paid party": name/contact/bank fields, `openingBalance`, `currentBalance`, `advanceBalance`, `isActive/isArchived`. **Nothing goods-specific lives on it.**
- No separate `BalanceService` — balance math is inlined in `bills.service.ts`. Every balance-affecting action writes an append-only `VendorTransaction` row (`type`: `ADVANCE_GIVEN | BILL_APPROVED | VENDOR_PAYMENT | ADVANCE_APPLIED | REVERSAL`, plus `outstandingAfter`/`advanceAfter`). There are no separate Advance/Payment models — both are just `VendorTransaction` rows.
- Bill rule (the exact rule Phase 6 must follow): **create** allowed for `site_supervisor`, `admin`, `accountant` — starts `status: 'pending'` always, *except* `admin` can create directly as `'approved'`. **Approve/reject**: `admin`, `accountant` only. **Void**: `admin` only (reverses the ledger entry). A bill links via nullable `vendorId`; balance only moves once a vendor is set and the bill is approved.
- Frontend vendor screens to mirror for contractors: `frontend/app/(dashboard)/admin/vendors/`, `admin/balance/vendor/`, `accountant/balance/vendor/`, `components/vendor-payments-page.tsx`, `lib/api/vendorsApi.ts`.

#### 5. Decision: Option B — fully separate `Contractor` flow (finalized 2026-11-30)

Superseded from the earlier Option A recommendation. Client decision: separate `Contractor`/`ContractorTransaction`/`ContractorBill` tables, copying the existing vendor/bill patterns as new code rather than sharing or branching them. `Vendor`, `VendorTransaction`, `Bill`, `BalanceService` and report code stay completely untouched — no new FK on `Bill`, no conditional logic added anywhere in the existing services. See "Decision" section at the top of this file for the full rationale and the open item about supervisor site-scoping.

#### 6. Concrete plan, Phases 1-6 (revised for Option B)

**Phase 1 scope narrowed (client decision 2026-11-30):** `ContractorTransaction` and `ContractorBill` (the ledger and the generated bill) move to **Phase 6**. Phase 1 is schema + CRUD + approve/modify/reject + site-scoping only, for `Contractor` (party + login link), `UserSite`, `WorkDoneRequest`, `DemandRequest`, `GoodsReceipt`. `WorkDoneRequest` does **not** get a `contractorBillId` FK yet (that table doesn't exist until Phase 6) — it's added in Phase 6's migration alongside `ContractorBill`, additive at that point too.

**Phase 1 — backend (additive migration + entirely new modules, zero changes to existing vendor/bill code)**
- Prisma migration, additive only, applied to local dev DB only:
  - Add `contractor` to the `Role` enum.
  - New `Contractor` model, mirroring `Vendor`'s party fields as a separate table: name/contact/bank details, `openingBalance`, `currentBalance`, `advanceBalance`, `isActive`/`isArchived`, timestamps. (Balance fields exist on the row now; nothing writes to them until Phase 6's ledger/bill work.)
  - Link login to party record: nullable unique `contractorId` on `User`. New precedent (no one-to-one FK from `User` exists today) — same as flagged in finding #3.
  - New `UserSite` join table (`userId, siteId, @@unique([userId, siteId])`) — **shared by contractors and supervisors** (per the 2026-11-30 client update). Assignment is mandatory for supervisors going forward; see the backfill requirement and rollout order above before this is enforced anywhere beyond local dev.
  - New request models, each with `siteId`, `createdById`, `status`, `reviewedById`, `reviewedAt`, `rejectionReason`, timestamps:
    - `WorkDoneRequest`: `description, quantity, unit, rate, amount` (submitted) + `approvedQuantity, approvedRate, approvedAmount` (nullable, filled on approve/modify) + `inspectionNotes` + `photoUrls String[]` + `inspectionPhotoUrls String[]` + a `WorkDoneRequestChange` history table (`field, oldValue, newValue, changedBy, changedAt`) for the audit trail + an explicit `contractorId` FK (separate from `createdById`) identifying whose request/bill this is, since `createdById` can now be a supervisor acting on the contractor's behalf + a `selfApproved Boolean @default(false)` field, set server-side when `createdById === reviewedById` at approval time. No `contractorBillId` yet — added additively in Phase 6 once `ContractorBill` exists.
    - `DemandRequest` + `DemandLineItem(item, quantity, unit)`, optional `vendorId` (goods still flow to the existing, unchanged vendor bill path). Contractor-only creation, per the client's wording — the on-behalf-of pattern is Work Done Request only.
    - `GoodsReceipt` + `GoodsReceiptLineItem(item, quantity, unit)`, optional link to an approved `DemandRequest`, `photoUrls String[]`. Contractor-only creation.
- Endpoints:
  - `POST /contractors` (admin-only, new): creates `User(role=contractor)` + `Contractor` + initial `UserSite` assignments together in **one transaction**.
  - `POST /users`: add a guard/validation to **reject `role: contractor`** explicitly (small, additive change — only adds a rejection branch for the new role value; no behavior change for `admin`/`accountant`/`site_supervisor` creation).
  - Site-assignment endpoint, guarded to `admin` **and** `accountant`: manage `UserSite` rows for either a contractor or a supervisor.
  - Contractor: create/list-own/view-own/edit-or-cancel-while-pending/resubmit-after-rejected for the three request types, scoped to their `UserSite` sites.
  - Supervisor: create a Work Done Request on behalf of a contractor (contractor picklist restricted to a contractor sharing the **same** site as the supervisor for that specific request — the shared-site rule above); list pending, view, approve / modify-and-approve / reject (reason required) — **site-scoped to their `UserSite` assignments** for the three Phase 1 entities (work requests, demands, GRNs). Existing invoice/bill/site/report endpoints are untouched. (Contractor-bill site-scoping is a Phase 6 concern, once `ContractorBill` exists.)
  - Admin: read-all.
  - A seed/admin backfill script, run manually once (not wired into any automatic trigger, and never re-run against newly-created sites): assigns every existing `site_supervisor` to every existing `Site`, to be run before enforcement goes live anywhere beyond local dev (see rollout order above).
- Reuse the presigned-upload endpoint unchanged; store returned `objectUrl`s into the new `String[]` columns.
- Jest tests (new ground, per finding #3), per the client's explicit list:
  1. Site-scoping: a supervisor cannot see or act on (list/view/approve/modify/reject) a request for a site they're not assigned to.
  2. The contractor-and-supervisor shared-site rule: a supervisor can only create a Work Done Request on a contractor's behalf when the request's site is assigned to both of them.
  3. `selfApproved` is set when `createdById === reviewedById`, and left `false` otherwise.
  4. The modify audit trail: a supervisor's modify-and-approve records old/new values and who/when in `WorkDoneRequestChange`.
  - Also covered opportunistically while building: `POST /users` rejects `role: contractor`, and the site-assignment endpoint rejects `site_supervisor`/`contractor` callers.

**Phase 2 — Expo scaffold**: unchanged from the original plan.

**Phase 3/4 — screens**: unchanged in shape; supervisor screens DO filter/scope by assigned site (superseded by the 2026-11-30 client update above — supervisor site-scoping is mandatory, not deferred).

**Phase 5 — web (admin/accountant) screens (added 2026-12-01, between Phase 4 and the old Phase 5)**
- `frontend/`, new admin/accountant-only screens, reusing the Phase 1 endpoints directly (no new backend work expected — flag back if a gap is found while building):
  - Create contractor (`POST /contractors`): name/login, party details, initial site assignment, in one form.
  - Assign sites to supervisors and to contractors (`POST`/`GET`/`DELETE /site-assignments`), guarded to `admin`/`accountant` same as the API.
  - List Work Done / Demand / GRN requests (read-only for now — approve/modify/reject stays supervisor-only on mobile, per the confirmed flow: "Admin only reviews for mistakes").
- This is the only phase that goes on the web before Phase 6; it exists so admin/accountant aren't blocked on the mobile app to create a contractor or fix a site assignment.

**Phase 6 — contractor bill generation (revised scope, moved here from Phase 1 per client decision 2026-11-30)**
- Migration adds `ContractorTransaction` (mirrors `VendorTransaction`) and `ContractorBill` (+ line items, mirrors `Bill`), plus the `contractorBillId` unique FK on `WorkDoneRequest` added additively at this point.
- On `WorkDoneRequest` approval, create a `ContractorBill` through **new**, copied bill-creation logic (not the existing `bills.service.ts` path, not shared code) against the contractor's linked `Contractor` row.
- Status: proposed `pending`, **pending explicit client confirmation** — do not finalize without an answer, since `ContractorBill` is a new model with no existing rule to literally inherit.
- Enforce "only one bill per request" via the `contractorBillId` unique FK (test this).
- Voiding/deleting a `ContractorBill`: new, separate logic mirroring the existing admin-only void rule — not shared code.
- Web: fully separate contractor screens (list, balance, payment, report) under their own routes, copying the vendor screen pattern as new components — not a filtered vendor list.
- Any supervisor-facing contractor-bill view also gets site-scoping at this point, consistent with the Phase 1 pattern.

- Open item before Phase 6: `ContractorBill`'s starting status (currently proposed `pending`, awaiting client confirmation).

### Phase 1 — DONE (2026-11-30), awaiting client review

Built, migrated to local dev DB, build clean, 12/12 Jest tests passing. **Nothing committed, nothing deployed, no migration applied anywhere beyond local dev.**

**Schema** (`backend/prisma/schema.prisma`, migration `backend/prisma/migrations/20261130153206_mobile_phase1_contractor_requests/`):
- `Role` gets `contractor`; new `RequestStatus` enum (`pending|approved|rejected|cancelled`) for the new entities — kept separate from the existing `InvoiceStatus` since `voided` doesn't apply here and `cancelled` does.
- `Contractor` (separate party table, mirrors `Vendor`'s fields) + `User.contractorId` (new nullable unique FK, the login↔party link).
- `UserSite` (shared contractor + supervisor site-scoping join table).
- `WorkDoneRequest` (+ `contractorId` separate from `createdById`, `selfApproved`, submitted vs. approved values) + `WorkDoneRequestChange` (audit trail).
- `DemandRequest` + `DemandLineItem`, `GoodsReceipt` + `GoodsReceiptLineItem`.
- Confirmed purely additive: no `DROP`/`ALTER COLUMN` touching any existing table in the generated SQL. `Vendor`, `VendorTransaction`, `Bill`, `Invoice`, `BalanceService`, and all report code are untouched.
- Migration tooling note: this environment's terminal is non-interactive, so `prisma migrate dev` refused to run. Used `prisma migrate diff --from-url ... --to-schema-datamodel` to generate the SQL, reviewed it, hand-placed it as a normal timestamped migration file, then applied with `prisma migrate deploy` (the non-interactive equivalent) — same end result, a normal tracked migration.

**Backend code** (all new, following the existing `bills`/`users` module conventions — flat `controller.ts`/`service.ts`/`module.ts`/`dto.ts`, no changes to `bills`, `vendors`, or `invoices` modules):
- `backend/src/common/site-access/` — shared `SiteAccessService` (`assertAssigned`, `getAssignedSiteIds`), used by every new module.
- `backend/src/contractors/` — `POST /contractors` (admin-only, creates `User(role=contractor)` + `Contractor` + initial `UserSite` rows in one transaction); `GET /contractors` (admin/accountant: all; site_supervisor: scoped to their assigned sites, for the on-behalf-of picklist); `GET/PATCH /contractors/:id`.
- `backend/src/site-assignments/` — `POST/GET/DELETE /site-assignments`, guarded to `admin`+`accountant`, works for both `site_supervisor` and `contractor` users.
- `backend/src/work-done-requests/` — create (contractor, or supervisor on-behalf-of with the shared-site rule), list/view (site- and own-data-scoped), update/cancel/resubmit (contractor, while pending/rejected), approve, modify-approve (writes `WorkDoneRequestChange` rows only for fields that actually changed, always populates `approvedQuantity/Rate/Amount`), reject.
- `backend/src/demand-requests/` and `backend/src/goods-receipts/` — contractor-only creation, supervisor/accountant/admin approve/reject (no modify, per the client's flow), same site-scoping pattern. `GoodsReceipt` validates an optional `demandRequestId` link is `approved` and same-site.
- `backend/src/users/users.service.ts` — now rejects `role: contractor` (`POST /users` can't create a contractor login; must go through `POST /contractors`).
- `backend/src/auth/jwt.strategy.ts` — small additive change: `contractorId` added to the `req.user` select, so contractor requests can resolve their linked `Contractor` row.
- `backend/src/app.module.ts` — five new modules registered.
- `backend/prisma/backfill-supervisor-sites.ts` — the one-time, manually-run backfill script (not wired into `prisma db seed`, not run automatically, idempotent, prints a verification count of any supervisor left with zero assignments).

**Tests** (`npm test`: 3 suites, 12 tests, all passing):
- `work-done-requests.service.spec.ts` — covers all four of the client's required cases: (1) a supervisor cannot view/approve/reject a request for an unassigned site, and CAN for an assigned one, plus list-filtering restricted to assigned sites; (2) the shared-site rule — rejects when only the supervisor is assigned, rejects when only the contractor is assigned, succeeds only when both are; (3) `selfApproved` set true/false correctly; (4) the modify audit trail — a changed field produces a `WorkDoneRequestChange` row with correct old/new values, an unchanged field does not, and a plain approve with no modifications writes zero change rows.
- `users.service.spec.ts` — `POST /users` rejects `role: contractor` before touching the database.

**Decisions made while implementing (small, additive, flagging per the working rules):**
- Request statuses got their own `RequestStatus` enum rather than reusing `InvoiceStatus`, since `voided` doesn't apply to requests and `cancelled` does — same shape/spirit, separate enum so it can't drift against bill semantics.
- `approvedQuantity/Rate/Amount` are always populated on approval (defaulting to the submitted values when nothing was changed), not left null when unmodified, so "submitted vs. approved" can always be compared later and Phase 6's billing always has a single source of amount to use.
- `GET /contractors` is also readable by `site_supervisor` (scoped to their assigned sites) — needed so the mobile app can offer a valid contractor picklist for the on-behalf-of flow; not explicitly requested but a direct consequence of that feature.

**Open items (unchanged from before this phase, still need your input):**
1. `ContractorBill`'s starting status for Phase 6 (proposed `pending`) — still awaiting your confirmation with the client.
2. The backfill script's broad default (every existing supervisor → every existing site) is approved for the one-time run; it has not been run yet in any environment — it's a script in the repo, ready for you to run locally first, then (per the rollout order above) in staging/production after taking your own Neon backup branch.

**Not done, by design (confirm before Phase 2):** nothing was committed to `feature/mobile`, and no migration was applied anywhere beyond this local dev DB.

### Phase 2 — DONE (2026-12-01), awaiting client review

Expo app scaffolded in `mobile/`, all checks passing. **Nothing committed.**

**Scaffold:** `npx create-expo-app@latest mobile` (default template, Expo SDK 58, TypeScript, expo-router, `src/app/` routing, `typedRoutes` + `reactCompiler` experiments on). Added `expo-secure-store`, `@reduxjs/toolkit`, `react-redux` via `npx expo install` (per the project's own `AGENTS.md`, which also flagged that Expo SDK 58 is newer than training data — current API names below were confirmed against the live docs, not memory). Removed the template's demo screens/components (`explore.tsx`, the two-tab `app-tabs.*`, `animated-icon.*`, `external-link.tsx`, `hint-row.tsx`, `web-badge.tsx`) — kept the generically useful theme/hook primitives (`themed-text`, `themed-view`, `use-color-scheme`, `constants/theme.ts`).

**Auth + navigation** (`src/`):
- `auth/secureStore.ts` — JWT + user JSON in `expo-secure-store` (`saveAuth`/`loadAuth`/`clearAuth`). Android/iOS only — not supported on web, which is fine since this app is Android-only per the confirmed flow.
- `store/authSlice.ts` + `store/store.ts` — `token`, `user`, and a `bootstrapped` flag (set once `secureStore` has been checked on app start).
- `api/baseApi.ts` + `api/authApi.ts` — RTK Query, mirroring `frontend/lib/api/baseApi.ts`'s shape (`fetchBaseQuery`, bearer header from state, 401 → clear credentials). Base URL from `EXPO_PUBLIC_API_URL` (Expo's client-exposed env var convention), not hardcoded.
- `app/_layout.tsx` — root layout: waits for the `bootstrapped` flag (showing a spinner under the native splash screen) before rendering navigation, then uses `Stack.Protected` (the current SDK 58 API, confirmed against the live docs — nested/guard-based protected routes, not the older SDK ≤52 redirect-in-layout pattern) with four mutually-exclusive guards: unauthenticated → `login`, `role === 'contractor'` → `(contractor)` group, `role === 'site_supervisor'` → `(supervisor)` group, any other authenticated role → `unsupported-role`.
- `app/login.tsx` — email/password form, calls `POST /auth/login`, persists via `secureStore`, dispatches `setCredentials`.
- `app/unsupported-role.tsx` — the required message screen for roles other than contractor/site_supervisor, with a log-out button.
- `app/(contractor)/` — tab layout (`index`=Work Done, `demand`, `grn`, `my-requests`), each a placeholder screen for now — the real forms are Phase 3.
- `app/(supervisor)/` — tab layout (`index`=Pending), placeholder — the real approve/modify/reject screen is Phase 4.

**Config:** `app.json` — name `SiteLedger`, slug `siteledger-mobile`, `android.package: com.siteledger.mobile` (needed for the Phase 8 EAS build). `.env.example` added (not a real `.env`) with `EXPO_PUBLIC_API_URL` guidance, including the Android-emulator-vs-physical-device distinction (`10.0.2.2` vs. LAN IP).

**Checks run (all passing):** `npx tsc --noEmit`, `npx expo lint` (had to fix one pre-existing scaffold lint error in a web-only hook, unrelated to this app's Android target — rewrote a `setState`-in-effect hydration guard to use `useSyncExternalStore`, same behavior), `npx expo-doctor` (20/20).

**Not done, by design:** no code for Phases 3-4 (the placeholder screens are intentionally empty); nothing committed to `feature/mobile`; no EAS/build config yet (Phase 8).

**Next step for you:** review, then say go-ahead to commit (`mobile/` only, per the new commit-scoping rule) and/or start Phase 3.

### Phase 3 backend addendum — DONE (2026-12-02), pending migration

Before building the Phase 3 mobile screens, checked the Phase 1 endpoints against what Phase 3 actually needs and found three gaps. Flagged them instead of working around them silently; you approved fixing all three as a backend-only addition. Build clean, 6 suites / 26 tests passing (up from 3 suites / 12 tests in Phase 1).

**Gap 1 — no self-service "my assigned sites" endpoint.** `GET /site-assignments` was admin/accountant-only; `GET /sites`/`GET /sites/active` return ALL sites, unscoped. A contractor or supervisor's own JWT had no way to fetch just their own assigned sites, needed for the site picker on all three Phase 3 forms.
- Added `GET /site-assignments/me` (`site-assignments.controller.ts`), method-level `@Roles('contractor', 'site_supervisor')` overriding the class-level admin/accountant guard (confirmed via `RolesGuard`'s `getAllAndOverride`, method wins over class). Takes no query params — reads only `req.user.id` from the JWT, so a caller can never request another user's assignments.
- `SiteAssignmentsService.findMine(userId)` — `prisma.userSite.findMany({ where: { userId } })`, same shape as the existing `findAll` but hard-filtered to the one id passed in.
- `GET /sites` and `GET /sites/active` were left exactly as they were — not widened, per your instruction.
- Test: `site-assignments.service.spec.ts` — `findMine` only ever queries by the exact userId given it, proven by calling it with two different ids back to back and checking each call's `where`.

**Gap 2 — `DemandRequest` had no `notes` field.** Not in the schema, DTO, or service (only `GoodsReceipt` had `notes`), but the confirmed Demand Request flow needs it.
- Schema: `notes String?` added to `DemandRequest` (additive, nullable, no other change).
- **Migration applied 2026-12-02**: `backend/prisma/migrations/20261202120000_demand_request_notes/migration.sql` — one line, `ALTER TABLE "DemandRequest" ADD COLUMN "notes" TEXT;`, generated via `prisma migrate diff --from-url ... --to-schema-datamodel` (read-only against the DB) and hand-placed, same non-interactive-terminal workaround as Phase 1. You took a Neon backup branch first (staging and local dev are the same database), then ran `npx prisma migrate deploy` yourself — confirmed applied via `npx prisma migrate status` (18/18 migrations, schema up to date).
- `CreateDemandRequestDto.notes?` added; `DemandRequestsService.create` writes `notes: dto.notes ?? null`.

**Gap 3 — no edit/cancel/resubmit for Demand Request or Goods Receipt.** Only `WorkDoneRequestsController` had `PATCH` / `POST :id/cancel` / `POST :id/resubmit`; Demand Request and Goods Receipt only had create/list/view/approve/reject.
- Added `UpdateDemandRequestDto` (`vendorId?`, `lineItems?`, `notes?`) and `UpdateGoodsReceiptDto` (`demandRequestId?`, `lineItems?`, `photoUrls?`, `notes?`).
- Added `PATCH :id`, `POST :id/cancel`, `POST :id/resubmit` to both controllers, `@Roles('contractor')`, mirroring `WorkDoneRequestsController` exactly.
- Both services: `update`/`cancel` only for the creator while `status === 'pending'` (`getOwnPending` helper, same shape as `WorkDoneRequestsService`'s); `resubmit` only for the creator while `status === 'rejected'`, resets `status` to `pending` and clears `reviewedById`/`reviewedAt`/`rejectionReason`. A line-item replace (`lineItems` provided) runs inside `$transaction`: delete the existing line items, then nested-create the new ones alongside the field update. `GoodsReceiptsService` additionally re-validates a changed `demandRequestId` through the same rule as `create` (must be `approved`, same site) — factored into a shared private `assertValidDemandLink`.
- Tests: `demand-requests.service.spec.ts` and `goods-receipts.service.spec.ts` (both new) — creator-only edit, pending-only edit/cancel, rejected-only resubmit clearing review fields, line-item replacement, and (GRN only) the demand-link re-validation on update.

**Not done, by design:** nothing in this addendum touches `WorkDoneRequest`, `bills`, `vendors`, or any existing endpoint.

### Phase 3 — DONE (2026-12-02), awaiting review

Contractor screens built in `mobile/`. `npx tsc --noEmit`, `npx expo lint` (0 errors, 0 warnings), `npx expo-doctor` (20/20) all pass.

**Dependency added:** `expo-image-picker` (via `npx expo install`), plus its config plugin entry in `app.json` (camera/photo-library permission strings; microphone permission explicitly disabled since this app never records audio).

**Route structure change (new ground vs. Phase 2):** Phase 2's `(contractor)/_layout.tsx` was a bare `<Tabs>` with no way to push a non-tab screen (a request's detail/edit view) on top of it — React Navigation's bottom-tabs navigator switches tabs, it doesn't push screens. Restructured to the standard Expo Router "tabs + detail" pattern: `(contractor)/_layout.tsx` is now a `Stack` containing a nested `(tabs)` group (the moved Phase 2 tab files, unchanged in behavior) plus a sibling `request/[type]/[id]` screen. Caught one routing mistake before it shipped: Expo Router drops parenthesized group segments from the actual URL, so navigating to `/(contractor)/(tabs)/my-requests` would have 404'd — the working href is `/my-requests` (and `/request/${type}/${id}` for the detail screen). Verified with `tsc --noEmit` against `typedRoutes`.

**New files:**
- `mobile/src/types/requests.ts` — shared types for `WorkDoneRequest`, `DemandRequest`, `GoodsReceipt`, line items, matching the backend's `INCLUDE` shapes.
- `mobile/src/api/` — `workDoneRequestsApi.ts`, `demandRequestsApi.ts`, `goodsReceiptsApi.ts` (list/get/create/update/cancel/resubmit, RTK Query tags for cache invalidation), `siteAssignmentsApi.ts` (`GET /site-assignments/me`), `uploadsApi.ts` (presigned URL), `vendorsApi.ts` (`GET /vendors/active`, open to any authenticated role — used for the Demand form's optional vendor).
- `mobile/src/hooks/use-photo-upload.ts` — camera/gallery pick (`expo-image-picker`) → presigned URL → direct PUT to R2, mirroring `frontend/components/receipt-upload.tsx`'s web flow exactly (same presign-then-PUT-with-matching-Content-Type pattern); returns per-photo upload state so a form can block submit while any photo is still uploading. `mobile/src/hooks/use-site-options.ts` — wraps `siteAssignmentsApi` for the site pickers.
- `mobile/src/components/` — `button.tsx`, `text-field.tsx`, `status-chip.tsx`, `select-field.tsx` (generic single-select backed by a Modal + FlatList, used for site/vendor/demand-link pickers), `photo-picker.tsx`, `line-items-editor.tsx` (dynamic add/remove rows for Demand/GRN), and `forms/work-done-request-form.tsx` / `forms/demand-request-form.tsx` / `forms/grn-form.tsx` — each shared between the "create" tab screen and the "edit/resubmit" detail screen via a `mode` prop (site is shown read-only and can't be changed in edit/resubmit, matching the backend: none of the Update DTOs accept `siteId`).
- `mobile/src/app/(contractor)/(tabs)/index.tsx|demand.tsx|grn.tsx` — each now the real create form for its type (previously Phase 2 placeholders), resets after a successful submit.
- `mobile/src/app/(contractor)/(tabs)/my-requests.tsx` — combines all three request types into one list, type filter chips (All/Work Done/Demand/GRN), `StatusChip` per row, rejection reason shown inline, and for Work Done a note listing which fields the supervisor changed (from the `changes` audit trail) when present.
- `mobile/src/app/(contractor)/request/[type]/[id].tsx` — detail view for one request of any of the three types: read-only summary (site, fields, photos, rejection reason; for Work Done, submitted-vs-approved values with a strikethrough/arrow diff when the supervisor modified something, plus inspection notes/photos once approved); **Edit** + **Cancel** buttons while `pending`; **Resubmit** while `rejected` (reusing the same form component in `edit`/`resubmit` mode). Cancel asks for confirmation first.
- `mobile/src/lib/validation.ts` — a single `isPositiveDecimal` check shared by all three forms' client-side validation (the backend's `@IsDecimal` is the real source of truth; this just catches obvious mistakes before a round trip).

**Changed:** `mobile/src/app/(contractor)/(tabs)/_layout.tsx` — `screenOptions.headerRight` now renders `LogoutButton` on every tab (previously logout lived inside the Phase 2 `PlaceholderScreen`, which no longer exists now that real screens replaced the placeholders).

**Backend seed script (separate backend-only commit, not part of the mobile commit):** `backend/prisma/seed-test-contractor-supervisor.ts` — one-time, manually-run, idempotent, same pattern as `backfill-supervisor-sites.ts`. Creates one TEST contractor assigned to the first two existing sites, and a second TEST supervisor assigned to only the first of those two sites — so testing can exercise both the shared-site case and the site-scoping denial case. **Already run against the staging/local-dev database** (confirmed 2026-12-02): created `test.contractor@siteledger.test` (sites "143/23", "143/232") and `test.supervisor2@siteledger.test` (site "143/23" only), both password `TestPass123!`. A second run confirmed idempotency (both skipped, nothing duplicated). The script prints cleanup SQL at the end for removing this TEST data later.

**How to test each form on your phone:**
1. `cd mobile && npm install` (picks up `expo-image-picker`), copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_API_URL` per its comments (physical device needs your machine's LAN IP, not `10.0.2.2`).
2. Make sure the backend is running locally (`cd backend && npm run start:dev`) against the staging/local-dev database — the TEST accounts above already exist there.
3. `npx expo start`, scan the QR code with Expo Go on your Android phone (or run an emulator).
4. Log in as `test.contractor@siteledger.test` / `TestPass123!`.
5. **Work Done tab:** pick site "143/23", fill description/quantity/unit/rate/amount, attach a photo from the camera and one from the gallery, submit. Confirm it appears under **My Requests** as PENDING.
6. **Demand tab:** pick a site, add two line items, optionally pick a vendor, fill in Notes, submit.
7. **GRN tab:** pick the same site as an approved Demand (none will be approved yet at this point — that needs Phase 4 / a supervisor action — so the "Link to an approved Demand" picker will correctly show "No Demand linked" as the only option until then), add line items, attach a photo, submit.
8. **My Requests tab:** confirm all three show up, filter by type, tap one to open its detail screen.
9. On a PENDING request's detail screen: tap **Edit**, change a field, save — confirm the list reflects it. Tap **Cancel request**, confirm the confirmation dialog, confirm status becomes CANCELLED.
10. **Site-scoping check:** submit a Work Done Request on site "143/232" (the contractor's second site) as the contractor. There's no supervisor UI yet (that's Phase 4), but you can confirm scoping at the API level: log in as `test.supervisor2@siteledger.test` and call `GET /work-done-requests` — it must include the "143/23" request and must NOT include the "143/232" one.
11. **Resubmit:** rejecting a request also needs Phase 4 (supervisor actions) or a direct API call (`POST /work-done-requests/:id/reject` as an admin/accountant) — once something is REJECTED, open its detail screen and confirm **Resubmit** is offered and puts it back to PENDING.

**Not done, by design:** Phase 4 (supervisor approve/modify/reject screens) — so nothing in this phase can be approved or rejected from the app itself yet; offline support (Phase 7).

### Phase 3 UI fix — DONE (2026-12-02), committed

You hands-on tested Phase 3 on a device (Expo Go, after getting the Android emulator's `ANDROID_HOME`/`PATH` sorted) and flagged two things: the app's colors didn't match the web app, and the bottom tab bar had no icons. Both were scaffold gaps, not new requests — Phase 2/3 used generic Expo-template colors and never set `tabBarIcon`.

- Added `Brand` to `mobile/src/constants/theme.ts` — the exact hex values from `frontend/app/globals.css` (`navy #1B3A5C`, `amber #E8A33D`, `green #2F9E6E`, `rust #C4522E`, `paper #F6F5F1`, text-primary/secondary/muted, border). Replaced every hardcoded color across all Phase 2/3 screens and components (login, unsupported-role, logout button, placeholder screen, all Phase 3 forms/components/detail screen/list) — swept afterwards with a grep for the old placeholder hex values to confirm none were missed.
- Added `@expo/vector-icons` (Ionicons), `tabBarIcon` + brand-colored active/inactive tints on both the contractor tabs (hammer/cart/cube/list) and the supervisor tab (clock).
- **Not touched:** the splash screen and Android adaptive icon still use the original template's background color and a generic Expo logo graphic — changing just the background color without a real SiteLedger logo asset risked looking more broken, not less. Needs an actual icon/logo file from you whenever you have one.
- `tsc`, `lint`, `expo-doctor` all clean after the change. Committed as `c938d1c` (`mobile/` only).
