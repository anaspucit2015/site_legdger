# SiteLedger Mobile App — Progress

> Read this file first at the start of every new session or after any context reset.
> Continue from the "Next step" line below instead of re-exploring the repo.

## Next step

Phases 1-4 are all **committed and pushed** to `feature/mobile` (`0aa48ea`), migration applied, hands-on tested by you on a device. **Not deployed** (mobile is never deployed to Render/Vercel — see "What goes to production" below; this just means no EAS build yet, which is Phase 8).

Phases 5 through 8 are all committed (see their log entries). Phase 8's actual EAS cloud build is **queued, not yet confirmed finished** — see the Phase 8 log entry for the build URL. **Start here next session:** check the build finished, download and install the APK on an Android device, confirm it launches and talks to the real backend. Also still open: the Phase 7 retry/failure path (untested) and your click-through of the Phase 6 web screens (also still not browser-tested).

Open items, not blocking Phase 6:
1. **Contractor's "My Requests" tab is now redundant** (flagged 2026-12-04, not acted on) — since the Phase 4 follow-up restructuring gave each of the Work Done/Demand/GRN tabs its own filtered list, "My Requests" just duplicates that combined across types. Left in place; remove if/when you confirm you don't want it.
2. **No real SiteLedger logo/icon asset** — the app icon and splash screen still use the original Expo template's generic graphic (flagged back in the Phase 3 UI fix, still open). The login screen now has a real logo (ported from `frontend/components/logo.tsx`, see the Phase 4 follow-up log entry), but the app icon/adaptive icon/splash image are unchanged.
3. **GRN fulfillment tracking** — the Phase 4 follow-up added a UX pre-fill (picking a linked Demand pre-fills its line items), but there is no tracking of how much of a Demand's line item has been received-so-far across one or more GRNs. Deferred until the client asks for it (see the Phase 4 follow-up log entry for the schema-change tradeoff).
4. **Two stale test `WorkDoneRequest` photo records** in the local/staging DB (`cmx8zarfu0001le5w3d19r615`, `cmx90u6kz0001pey476p2il4w`) have broken `photoUrls` from before the Phase 4 follow-up's upload fix — cosmetic only, safe to ignore or cancel from the app.
5. **`admin/users/page.tsx`'s role-badge map has no `'contractor'` entry** (flagged in the Phase 5 log) — contractor logins now appear in that unfiltered list with an unstyled badge. Cosmetic only, outside Phase 5's scope.

Note: `feature/mobile` also has `main` merged into it (2026-12-02, via `git pull origin main`), which brought in a new root `CLAUDE.md` (working rules for Claude Code) — unrelated to the mobile work, nothing to act on here.

Commit scoping, effective 2026-12-01: every commit stays within exactly one of `backend/`, `frontend/`, `mobile/`, or `docs/` — never mixed. No root-level `package.json`/workspace/lock file is added or changed.

## Decision (finalized 2026-11-30) — Option B, fully separate Contractor flow

- **Separate `Contractor` table** (not a `type` field on `Vendor`). `Vendor`, `VendorTransaction`, `Bill`, `BalanceService`, and all existing report code are **untouched** — no new FK on `Bill`, no branching added to any existing service.
- New, separate tables: `Contractor`, `ContractorTransaction`, `ContractorBill` (+ its line items, mirroring `Bill`'s shape). New endpoints and new web screens for contractor balance, payment and reports — **copying** the existing vendor patterns as new code, not sharing/branching the existing services.
- Login link: nullable unique `User.contractorId`. `Contractor` + `User` are created **together in one transaction** via a new `POST /contractors` (admin-only). The existing `POST /users` must explicitly **reject `role: contractor`** so a contractor login can't be created without its party record.
- Site assignment: ~~the `UserSite` join table is for **contractors only**~~ — **superseded, see "Client update 2026-11-30" below: `UserSite` now applies to supervisors too, and assignment is mandatory for them.**
- Photos as `String[]` columns and the audit-trail history table (`WorkDoneRequestChange`, shaped like `TaskRateHistory`) — both confirmed, unchanged from the earlier proposal.
- Generated contractor bill status: proposed `pending` — **finalized, see "Decision (2026-12-07)" below.**

## Decision (2026-12-07) — ContractorBill approval model

- `ContractorBill` is generated automatically when a `WorkDoneRequest` is approved (plain approve or modify-and-approve, by any role allowed to review — `site_supervisor`, `accountant`, or `admin`), and always starts `status: 'pending'`.
- **Approving, voiding, or editing the amount of a `ContractorBill` is `admin`/`accountant`-only — `site_supervisor` is explicitly excluded**, enforced server-side (role guard on those three actions), with tests proving a `site_supervisor` caller is rejected on each. A supervisor approving the underlying `WorkDoneRequest` only ever produces the pending bill; it never approves it, even when `selfApproved` is true.
- The contractor's balance (`ContractorTransaction`/`currentBalance`) only changes on that admin/accountant bill approval — never at bill generation time.
- **Exactly one `ContractorBill` per `WorkDoneRequest`** — enforced via the unique `contractorBillId` FK (as already scoped in the Phase 1 notes below), with a test proving a second approval/generation attempt against the same request cannot create a second bill.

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
| 4 | Supervisor screens: pending list, inspection notes and photos, approve / modify / reject | DONE — committed & pushed |
| 5 | Web (admin/accountant/supervisor): create contractor, assign sites, review (approve/modify/reject) Work Done/Demand/GRN requests — scope expanded 2026-12-07 | DONE — committed |
| 6 | Auto-generated contractor bill on approved work, balance and payments through a new vendor-style ledger, web screens for contractors | DONE — committed, backend + web screens, both migrations applied |
| 7 | Offline support for the forms | DONE — committed, device-tested (contractor creation only; retry/failure path not yet tested) |
| 8 | Android build (EAS APK) and distribution | Committed — EAS linked, icons, eas.json; cloud build queued, awaiting completion + install confirmation |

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

### Phase 4 — DONE (2026-12-04), committed & pushed (`0aa48ea`)

Supervisor review screens built, backend untouched (Phase 1's `/approve`, `/modify-approve`, `/reject` endpoints and site-scoping were already sufficient — no new backend work needed this phase). Built, then hands-on tested by you on a device across several rounds, with real bugs found and fixed along the way (detailed below). `tsc`, `expo lint`, `expo-doctor` all pass after every round (one pre-existing, unrelated SDK patch-version drift warning in `expo-doctor` throughout — not introduced by this work).

**API layer** (`mobile/src/api/workDoneRequestsApi.ts`, `demandRequestsApi.ts`, `goodsReceiptsApi.ts`): added the missing approve/modify-approve/reject mutations (none of the three had them — only create/list/update/cancel/resubmit existed from Phase 3), plus a `listXRequestsForReview` query per type taking optional `{siteId, status}` filters, hitting the same Phase 1 `GET` endpoints the contractor's own list already used — the backend auto-scopes a `site_supervisor` caller to their assigned sites when `siteId` is omitted, so no new backend filtering logic was needed.

**Initial build — supervisor screens:**
- Restructured `(supervisor)/_layout.tsx` from a bare `Tabs` into a `Stack` wrapping a `(tabs)` group plus a `review/[type]/[id]` detail screen — same pattern Phase 3 used for the contractor side. Deleted the Phase 2 placeholder screen and (once nothing referenced it any more) the now-dead `placeholder-screen.tsx` component.
- `review/[type]/[id].tsx`: read-only summary per type (site, contractor, submitted values, photos). Work Done gets **Approve**, **Modify & Approve** (new `components/forms/modify-approve-form.tsx` — editable quantity/rate/amount, inspection notes, inspection photos), and **Reject**; Demand and GRN get **Approve**/**Reject** only, no modify, matching the confirmed flow. Rejection reason is collected via a new `components/reject-reason-modal.tsx` (nothing like it existed — `Alert.alert` has no text-input primitive, so this needed a real modal + `TextField`).

**Follow-up round 1 — you flagged the restructure wasn't matching your intended UX; rebuilt per your direction:**
- **Separate bottom tabs per type, not one combined list.** Supervisor's `(tabs)` went from a single "Pending" tab (type filter chips + hardcoded `status=pending`) to three tabs — Work Done / Demand / GRN — each its own list screen, mirroring the contractor's tab layout and icons.
- **Status filter capsule on every list screen:** All / Pending / Approved / Rejected chips (defaulting to Pending), plus the existing site filter dropdown, on all three supervisor tabs.
- You then asked for the same list-first UX on the **contractor** side too: each of the Work Done/Demand/GRN tabs changed from "the create form directly" to a list (status chips: All/Pending/Approved/Rejected/Cancelled) with a "+ New … Request" button at the top. The create form moved out to its own screen, `(contractor)/request/[type]/new.tsx` (new sibling route next to the existing `request/[type]/[id].tsx`, registered in `(contractor)/_layout.tsx`'s `Stack`), submitting then `router.back()`-ing to the list instead of resetting in place. Flagged, not acted on: this makes the pre-existing "My Requests" tab redundant now that each type has its own filtered list — see "Next step" above.

**Follow-up round 2 — bugs found testing on-device, each fixed same session:**
1. **Keyboard covering input on Demand/GRN forms** ("adding items, it hides behind the keypad, should scroll"). Root cause: `KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}` is a no-op on Android. Fixed by using `'height'` for Android and adding `paddingBottom: 220` to the `ScrollView` content, applied to both the create screens and the edit/resubmit paths (`demand.tsx`, `grn.tsx`, and the Demand/GRN branches of the contractor detail screen). Same fix applied to the login screen when you asked "same goes for login screen."
2. **No show/hide toggle on the login password field** — added an eye icon (`@expo/vector-icons`) that toggles `secureTextEntry`.
3. **Photos not rendering on the supervisor review screen** ("image section just shows gray"), plus a request to add tap-to-view. Two separate things:
   - Added a new shared `components/photo-gallery.tsx` (`PhotoGallery`) — tappable thumbnails open a full-screen swipeable viewer with a close button. Replaced the duplicated local `Photos` helper in both the contractor detail screen and the supervisor review screen with this one component.
   - The "gray box" itself was **not a mobile bug** at first — investigated by pulling a real `photoUrl` from the DB and curling it directly: R2 returned `HTTP 200` but the body was literally `"File not found"` (confirmed via `ETag`/`Last-Modified` headers that this was genuinely-stored object content, not a 404 page). First assumption was stale Phase 3 test data. **You then tested a fresh upload and it also failed** — so this was live, not stale. Root cause: `use-photo-upload.ts`'s `fetch(localUri).blob()` step was silently resolving to wrong content on-device (never threw, so the only check in place — whether the R2 **PUT** succeeded — passed every time, masking the corruption). Fixed by switching to `expo-file-system`'s `FileSystem.uploadAsync()` (`httpMethod: 'PUT'`, `uploadType: BINARY_CONTENT`), which streams the file from disk via native code instead of RN's `fetch`/`Blob` bridge — Expo's recommended approach for this exact upload pattern. Added `expo-file-system` as an explicit dependency (`npx expo install`) and registered its config plugin in `app.json` (needed for the eventual EAS build; a no-op in Expo Go, which is how testing has happened so far). **You confirmed this fixed it** ("tested worked"). The two earlier corrupted test records are listed under "Next step" above — cosmetic only, nothing to fix in them.
4. **No brand icon on the login screen.** There is still no real SiteLedger logo/icon asset in the repo (the app icon is still the generic Expo scaffold graphic — same gap flagged in the Phase 3 UI fix). You pointed at `frontend/components/logo.tsx` (an inline SVG: navy square, white clipboard, amber clip + dot) as something to reuse. Ported it to `mobile/src/components/logo.tsx` as plain `View`s scaled from the same 40×40 coordinate space (React Native can't render raw `<svg>` without an extra native dependency, and the shapes are simple enough not to need one), using the same `Brand` colors. Wired into the top of the login screen. The app icon/adaptive icon/splash screen are still unchanged — only the login screen has a real logo now (see "Next step" above).
5. **GRN UX**: you raised that picking a linked Demand and then retyping its item lines from scratch was bad UX, and asked what to do about it. Agreed approach (your call): a pure frontend pre-fill, no schema change — picking a Demand in `grn-form.tsx` now pre-fills the line items editor from that Demand's lines (same item/unit, quantity defaulted to what was demanded), with a hint underneath ("adjust quantities to match what was actually received"). If the contractor had already typed something, a confirm dialog asks "Keep mine" vs. "Use Demand items" before overwriting. Explicitly deferred: real fulfillment tracking (received-so-far per Demand line, across possibly multiple GRNs) would need an actual schema addition and was scoped out for now, per your direction — add it later if the client asks for it.

**Commit:** all of the above — initial Phase 4 build plus every follow-up fix in this same session — landed in one commit, `0aa48ea` (`mobile/` only, 27 files), pushed to `feature/mobile`. Nothing else was touched; `backend/tsconfig*.tsbuildinfo` and the root `MOBILE_APP_PLAN.md` (pre-existing, untracked, unrelated) were explicitly left out of staging.

**Not done, by design:** Phase 5 (web admin/accountant screens) — supervisor/contractor can now fully exercise the Work Done/Demand/GRN request-and-review flow on mobile, but creating a contractor or fixing a site assignment still requires direct API calls, there's no web UI for it yet.

### Phase 5 — DONE (2026-12-07), committed

Web screens built in `frontend/`, plus a small backend addition — scope grew twice during the session (see below), past the original "read-only lists" plan. `npm run build` (frontend, type-checks all pages) and `npm test`/`npm run build` (backend) all pass. Verified against the local/staging DB via direct API calls (logged in as the seeded admin and as `test.supervisor2@siteledger.test`) — the new `?role=` filter, `/contractors`, `/site-assignments`, `/site-assignments/me`, and the three request-list endpoints all return exactly the shapes the new pages expect, and real Phase 3/4 test data renders correctly, including the known-corrupted stale photo records (open item above) which correctly fail to load. **Not click-tested in an actual browser this session** — the Claude-in-Chrome extension wasn't connected, so verification was `tsc`/`next build`/API-level only; a hands-on pass (forms, modals, the approve/modify/reject flows) is still worth doing.

**Backend** (`bb3f613`, `backend/` only): two small changes, both to existing Phase 1 code, neither touching migrations or `invoice`/`bill`/vendor logic.
- `GET /users` gained an optional `?role=` query param (`users.controller.ts`/`users.service.ts`) so the site-assignment picker can list all supervisors/contractors without being capped by the endpoint's existing pagination.
- `POST /contractors` widened from `admin`-only to `admin`+`accountant` (`contractors.controller.ts`) — the stricter guard was inconsistent with `POST /users`/`/vendors`/`/sites` (all admin+accountant) and wasn't a deliberate client decision per the Phase 1 notes; you confirmed both roles should work the same.
- One new test in `users.service.spec.ts` (`findAll` passes `role` through to the Prisma `where` when given, omits it when not). Full suite: 27/27 passing (up from 26).

**Frontend** (`18cfe87`, `frontend/` only), all new code following the existing `vendorsApi.ts`/`admin/sites/page.tsx` conventions (`injectEndpoints` RTK Query slices, `'use client'` pages with `PageHeader` + status-pill filters + `Table`/`Modal` from `@/components/ui`):
- `lib/api/contractorsApi.ts`, `siteAssignmentsApi.ts` (plus `getMySiteAssignments` → `/site-assignments/me`), `workDoneRequestsApi.ts`/`demandRequestsApi.ts`/`goodsReceiptsApi.ts` (list **and** approve/modify-approve/reject mutations), `usersApi.ts` (`role` filter), `baseApi.ts` (new tag types) — all against the Phase 1 endpoints, no backend gaps found beyond the two noted above.
- `app/(dashboard)/admin/contractors/page.tsx` — list + "Add Contractor" modal (full `CreateContractorDto` form incl. bank fields + a sites checkbox list feeding `siteIds` in the same create call) + deactivate/reactivate/archive.
- `app/(dashboard)/admin/site-assignments/page.tsx` — a Supervisor/Contractor toggle picks the candidate list, a searchable single-user picker, a sites checkbox list, "Assign" loops one `POST /site-assignments` per checked site (`Promise.allSettled`, reports partial failures). **Rows are grouped by user** (flagged by you after the first pass showed one row per `UserSite` pair, which got noisy for anyone with several sites): a single-site user shows the site name inline with a direct Remove; a multi-site user collapses to one row ("N sites", clickable) with a "View" action opening a modal listing every assigned site individually, each with its own Remove.
- `app/(dashboard)/admin/requests/{work-done,demand,grn}/page.tsx` **and** the equivalent `app/(dashboard)/site-supervisor/requests/{work-done,demand,grn}/page.tsx` (added in the same commit after you asked why supervisors only had this on mobile) — site/status filters (default Pending; the supervisor pages source their site filter from `/site-assignments/me` instead of all sites) and a detail modal per row. The detail modals (`components/requests/{work-done,demand,grn}-detail-modal.tsx`, shared across both the admin/accountant and supervisor pages) are **not** read-only — they carry the same Approve / Modify & Approve (Work Done only, with inspection notes + a presigned-upload inspection-photo picker, mirroring the mobile review screen) / Reject (reason required) actions already on mobile, since the Phase 1 role guards already allowed `site_supervisor`, `accountant`, and `admin` alike on all three actions — this was flagged as mobile-only in the original plan, then explicitly widened to the web by you mid-phase.
- `app/(dashboard)/layout.tsx` — added **Contractors**, **Site Assignments**, and a **Requests** group (Work Done / Demand / GRN) to the `admin` and `accountant` nav arrays (accountant pointing at the same `/admin/...` paths, matching the existing Sites/Vendors/Users convention), plus a **Requests** group to the `site_supervisor` nav array pointing at the new `/site-supervisor/requests/...` paths.

**Found but not fixed (flagging, not touching — outside Phase 5's stated scope):** `admin/users/page.tsx`'s `roleColors` map has no entry for `'contractor'` — contractor logins now appear in that unfiltered list (via `GET /users`) with an unstyled role badge. Cosmetic only.

**Incidental fix, not part of this phase's scope, done because it was blocking manual verification:** the backend's `start:dev` failed with `Cannot find module '.../dist/main'` — caused by the two stray `tsconfig.build.tsbuildinfo`/`tsconfig.tsbuildinfo` files sitting in the working tree (already flagged as not-to-commit scratch files): with `deleteOutDir: true` in `nest-cli.json`, `tsc`'s incremental cache thought nothing had changed and skipped re-emitting after `dist` was wiped. Deleted both stale files locally to unblock testing — not committed; this can recur if they reappear in your own working copy, same fix (delete, restart `start:dev`).

### Phase 6, backend slice — DONE (2026-12-07), committed (`acc95d5`)

Covers exactly the decision above — ContractorBill generation, and the admin/accountant-only approve/void/amount-edit actions. Contractor payments/advances and the web screens are explicitly **not** part of this slice (see "Not done" below). `npm test` (37/37, up from 27) and `npm run build` pass. Migration applied to the shared staging/local-dev DB after you took a manual Neon snapshot first; end-to-end tested against real data (the TEST contractor/supervisor accounts): approving a pending Work Done Request generated a `pending` `ContractorBill`; the test supervisor got `403` on approve/void/amount-edit; admin-approving it credited the contractor's `currentBalance` by exactly the bill amount ($0→$500); voiding it reversed the balance back to $0 and a second void attempt correctly got `400`; re-approving the already-approved Work Done Request correctly got `400` (confirming one bill per request holds).

**Schema** (`backend/prisma/schema.prisma`, migration `backend/prisma/migrations/20261207120000_contractor_bill_generation/`), purely additive — confirmed via the generated SQL, zero `ALTER`/`DROP` on any existing table:
- New enums `ContractorBillStatus` (`pending|approved|voided` — no `rejected`; an auto-generated bill isn't something a reviewer rejects, it's approved, voided, or amount-corrected while still pending) and `ContractorTxnType` (`BILL_APPROVED|REVERSAL` only for now — `CONTRACTOR_PAYMENT`/advance types get added additively once payments are actually designed, not speculatively now).
- New `ContractorBill` model (mirrors `Bill`, minus line items — a `WorkDoneRequest` already carries one amount) and `ContractorTransaction` (mirrors `VendorTransaction`, trimmed to what this slice uses).
- **The one-bill-per-request guarantee is the `@unique` on `ContractorBill.workDoneRequestId`** — `WorkDoneRequest` only gets a virtual Prisma back-reference (`contractorBill ContractorBill?`), no real column, so there's no redundant/second FK that could drift out of sync.
- `Contractor` gets `bills`/`transactions` reverse relations; its `currentBalance`/`advanceBalance` columns already existed from Phase 1, unused until now.

**Closing a latent race:** `WorkDoneRequestsService.reviewApprove`'s transaction was running at the default isolation level (unlike `BillsService.approve`/`.void`, which already use `Serializable`) — two concurrent `POST :id/approve` calls could both have passed the `status !== 'pending'` guard before either committed. Added the same `Serializable` isolation level to this transaction and generate the `ContractorBill` inside it, right after the status update. Nothing else in this file's existing logic (reject/update/cancel/resubmit) changed.

**New backend module** (`backend/src/contractor-bills/`, new code — `bills.service.ts`/`bills.controller.ts` for vendor bills are untouched):
- `contractor-bills.service.ts`: `findAll`/`findOne` scoped by role (admin/accountant: all; `site_supervisor`: via the bill's `workDoneRequest.siteId` against their assigned sites; `contractor`: their own bills only), mirroring `WorkDoneRequestsService`'s visibility pattern. `approve`/`voidBill`/`updateAmount` each **explicitly throw `ForbiddenException` for `site_supervisor`** as a server-side check independent of the controller's `@Roles` guard — defense in depth for a balance-affecting action, per your "enforce this on the server" wording. `approve` credits `Contractor.currentBalance` and writes a `BILL_APPROVED` transaction; `voidBill` mirrors `BillsService.void`'s reversal-guard pattern (checks the original transaction hasn't already been reversed); `updateAmount` is pending-only (editing after approval would desync the already-credited balance).
- `contractor-bills.controller.ts`: `GET /contractor-bills`, `GET /contractor-bills/:id` open to all four roles (service-scoped); `POST :id/approve`, `POST :id/void`, `PATCH :id` all `@Roles('admin','accountant')`.
- `contractor-bills.service.spec.ts` (new): the site_supervisor-exclusion test, approve credits balance + writes one transaction, void reverses + rejects a second void, amount-edit succeeds pending/rejects once approved. `work-done-requests.service.spec.ts` (extended): approving creates exactly one pending `ContractorBill` for the approved amount; a second approval attempt on an already-approved request is rejected before any bill-creation call happens.

**Not done, by design, per this slice's explicit scope:**
- Contractor payments/advances (`CONTRACTOR_PAYMENT`/`ADVANCE_GIVEN`/`ADVANCE_APPLIED` transaction types, a pay-contractor endpoint) — no decision has been made on payment methods or advance rules yet; this is the next open question for Phase 6, not guessed at here.
- Web screens (contractor bill list/balance views, an approve/void/amount-edit UI) — backend-first, same sequencing as every other phase; proposing this once the backend above is reviewed.
- No changes to `bills/`, `vendors/`, `BalanceService`, or any existing invoice/bill code.

**Incidental, noticed but not touched:** `npx prisma migrate status` (read-only) showed the database's applied-migrations table lists `20261117020000_vendor_opening_balance_cleanup_rollback` twice, which isn't present in the local `prisma/migrations/` folder — a pre-existing drift unrelated to this session. Flagged to you; not investigated or changed.

### Phase 6, backend slice 2 — contractor payments & advances — DONE (2026-12-07), committed (`8a19376`)

Mirrors `VendorsService`/`VendorsController` (`backend/src/vendors/`) as closely as possible, per your direction — give-advance, apply-advance, pay, a generic transaction-reverse, transactions ledger, and financial statement, all `admin`/`accountant`-only (zero `site_supervisor` access, matching 100% of Vendor's existing financial endpoints and the slice-1 decision). `npm test` (52/52, up from 37) and `npm run build` pass. Migration applied to the shared staging/local-dev DB; end-to-end tested against the real TEST contractor: gave a $200 advance (supervisor correctly got `403`), a second Work Done Request got approved through the web UI I'd built earlier in the session (generating its bill automatically — a nice confirmation the feature works outside my own test calls too), approved that $53,560 bill, applied the $200 advance against it, rejected a bank-transfer payment with no reference, paid the $53,360 remainder with one, reversed that payment (balance correctly restored), re-paid it, and confirmed reversing a `BILL_APPROVED` transaction is explicitly blocked with a message pointing at `voidBill` instead. Ended at `currentBalance: 0, advanceBalance: 0` — clean.

**Schema** (migration `backend/prisma/migrations/20261207150000_contractor_payments_advances/`), additive — 3 new enum values (`ADVANCE_GIVEN`, `ADVANCE_APPLIED`, `CONTRACTOR_PAYMENT`) and 2 new nullable/defaulted columns on `ContractorTransaction` (`paymentMethod`, `paymentRef`), plus `advanceAfter Decimal @default(0)` so every contractor transaction can always show both balances at that point in time (mirrors `VendorTransaction` exactly). **Retrofit to already-shipped slice-1 code**, same session: `ContractorBillsService.approve`/`.voidBill` now also set `advanceAfter` on the `ContractorTransaction` rows they write (they didn't before `advanceAfter` existed) — small, test-covered, not new scope.

**`backend/src/contractors/`**: `CreateContractorDto` gained an optional `currentBalance`, fixed as the permanent `openingBalance` baseline at creation (mirrors `CreateVendorDto` exactly — previously nothing set this field at all). New service methods `giveAdvance`/`applyAdvance`/`payContractor`/`reverseTransaction`/`getTransactions`/`getStatement`, each copied from the matching `VendorsService` method with `Contractor`/`ContractorTransaction` substituted in. New routes on `contractors.controller.ts`: `POST /contractors/transactions/:txnId/reverse` (registered before the `:id` routes, same ordering as Vendor's), `POST :id/advance`, `POST :id/apply-advance`, `POST :id/pay`, `GET :id/transactions`, `GET :id/statement`.

**One deliberate scope boundary**, not in `vendors.service.ts`: `reverseTransaction` explicitly rejects a `BILL_APPROVED`/`REVERSAL` transaction, pointing the caller at slice 1's `voidBill` instead — Vendor's generic reverse handles bill-reversal too (resetting the bill back to `pending`), but that conflicts with `voidBill`'s permanent-voiding semantic, so having both would mean two endpoints disagreeing about what "undoing a bill approval" means.

**Found, not fixed (matches an existing Vendor limitation, your call to leave it):** `getStatement`'s `reconciliationOk` check doesn't account for `REVERSAL` transactions — after voiding a bill, the stored balance is correct but the computed-vs-stored reconciliation flag reads `false`. Confirmed `VendorsService.getStatement` has the exact same gap (never subtracts `REVERSAL` from its debit total either), so this isn't a new bug, it's an inherited, pre-existing limitation of the pattern you asked me to mirror. You chose to leave both as-is rather than fix either.

**Not done, by design:** contractor self-service balance/statement viewing (mobile or web) — Vendor's financial endpoints are admin/accountant-only because vendors don't log in; contractors do, so this is a real product question for later, not decided here.

### Phase 6 — web screens (Contractor Bills + Contractor Payments) — DONE (2026-12-08), committed (`6b4c214`)

Closes out Phase 6 end-to-end — every backend endpoint from both slices now has a web UI, built mirroring the Vendor equivalents (`components/vendor-payments-page.tsx`, `admin/vendors/page.tsx`'s row actions) as closely as possible, per your direction. `npm run build` passes (frontend type-checks all pages, 4 new routes render), confirmed via curl that all four new routes return `200` against the running dev server. **Not click-tested in a browser this session** (same Claude-in-Chrome gap as Phase 5) — worth a hands-on pass before calling this fully done.

Two things you decided this round, not assumed:
- Skip Vendor's redundant second read-only `[id]/ledger` page — one combined Contractor Payments page (balance cards + ledger + actions together) is enough; add a "Payments" link on each Contractors-list row instead, preselecting that contractor via `?contractorId=`.
- Also build the Contractor Bills list page in this same round — slice 1's approve/void/amount-edit endpoints had no UI until now.

**New API code** (`frontend/lib/api/`):
- `contractorsApi.ts` extended with `ContractorTransaction`/`ContractorTransactionLedger`/`ContractorStatement` types (trimmed `VendorTransaction`-equivalents — no `invoiceReferenceNote`, no `INVOICE_APPROVED`) and `giveContractorAdvance`/`applyContractorAdvance`/`payContractor`/`reverseContractorTransaction`/`getContractorTransactions`/`getContractorStatement`. `CreateContractorBody` gained `currentBalance?` (wired to the opening-balance field added to the backend in slice 2).
- `contractorBillsApi.ts` (new file) — `getContractorBills`/`getContractorBill`/`approveContractorBill`/`voidContractorBill`/`updateContractorBillAmount` against the slice-1 endpoints, which had no frontend consumer at all before this.
- `baseApi.ts` gained `'ContractorBillRecord'` and `'ContractorTransaction'` tag types (`'ContractorBill'` wasn't reused as a tag name to avoid confusion with the existing unused `'Contractor'` tag).

**New pages**:
- `components/contractor-bills-page.tsx` + thin wrappers `app/(dashboard)/{admin,accountant}/contractor-bills/page.tsx` — status chips (All/Pending/Approved/Voided, default Pending) + contractor filter, table, and a 3-mode detail modal (view with Approve/Edit-Amount/Void buttons depending on status, edit-amount form, void-reason form) — mirrors the `WorkDoneDetailModal` mode pattern from Phase 5.
- `components/contractor-payments-page.tsx` + thin wrappers `app/(dashboard)/{admin,accountant}/contractor-payments/page.tsx` (wrapped in `<Suspense>` — the page reads an optional `?contractorId=` via `useSearchParams`, a new pattern for this codebase, required by Next.js for any `useSearchParams` usage) — near-identical to `vendor-payments-page.tsx`: balance cards, Give Advance/Apply Advance/Pay/Reverse actions (same visibility conditions as Vendor), ledger table, and all four modals, with the Pay form missing the vendor-only `invoiceReferenceNote` field.
- `admin/contractors/page.tsx`: added a "Payments" link per row (→ `/admin/contractor-payments?contractorId=`, same `<Link><Button></Button></Link>` pattern as Vendor's "Ledger" link) and an "Opening Balance (PKR) — optional" field in the Add Contractor form.
- `app/(dashboard)/layout.tsx`: added **Contractor Bills** and **Contractor Payments** flat links to both `admin` and `accountant` nav arrays, right after Site Assignments.

**Not done, by design:** no changes to `vendors`/`bills` modules, `vendor-payments-page.tsx`, `admin/payments/page.tsx`, or the Vendor ledger page — all new, parallel code. No contractor self-service view (see above). No Lifetime Activity-style balance-report page for contractors — the combined Payments page's balance cards already cover that; a second page would just duplicate it.

### Phase 7 — offline support for contractor request creation — DONE (2026-12-08), committed (`4be3e48`)

Scope confirmed with you before building: **contractor creation only** (Work Done, Demand, GRN) — edit/cancel/resubmit and all supervisor review actions still require connectivity, unchanged. Photos defer their actual R2 upload to sync time (picked offline → stored as a local file URI only). A failed sync attempt is marked `failed` with the server's message and stays in the queue — never silently dropped or retried in a loop; only a connectivity transition or an explicit Retry tap tries it again. `npx tsc --noEmit`, `npx expo lint`, `npx expo-doctor` (19/20 — the 1 failure is the same pre-existing SDK patch-version drift flagged back in the Phase 3 UI fix, unrelated to this work) all pass.

**Device-tested once, one real issue found and fixed same session:** you tested the Work Done happy path (airplane mode on → queued correctly, no error; airplane mode off → synced automatically) — it worked, but sync took noticeably longer than expected after reconnecting. Root cause: `use-network-status.ts` was gating on `NetInfo`'s `isConnected` flag alone, which flips `true` as soon as the radio reattaches — several seconds before `isInternetReachable` (DNS/DHCP actually working) catches up. The sync engine was firing into that half-connected window, where the first network request stalls before eventually going through. Fixed: `useNetworkStatus` now only reports "online" once `isInternetReachable === true` (not just non-false); `isConnected === false` is still immediately offline, and `isInternetReachable === null` (still determining) holds the previous state rather than flipping early. Also removed an unused `getIsOffline()` one-shot export from the same file (dead code, never ended up being called anywhere). Re-ran `tsc`/`expo lint`/`expo-doctor` after the fix — all still pass.

**Re-tested after the fix, confirmed working:** Work Done (sync now prompt, no more lag), Demand (no photos, straightforward queue/sync), and GRN (photos + optional linked-Demand picker) all queue offline and sync correctly once back online.

**Not yet tested:** the failure/retry path — forcing a sync failure (e.g. stopping the backend mid-sync) and confirming the "SYNC FAILED" chip, error message, and Retry button all work as designed. Worth doing before calling this fully verified, though the happy path across all three request types is now confirmed on a real device.

**New dependencies** (`npx expo install`): `@react-native-async-storage/async-storage` (persists the queue across app restarts), `@react-native-community/netinfo` (connectivity detection).

**New files**:
- `mobile/src/store/offlineQueueSlice.ts` + `offlineQueuePersistence.ts` — a plain Redux slice (not RTK Query — these are locally-authored pending actions, not server cache) holding `QueuedRequest` items (`id, requestType, payload, pendingPhotos, uploadedPhotoUrls, status: queued|syncing|failed, error, createdAt`), persisted to `AsyncStorage` via a `store.subscribe` hook in `store.ts` and rehydrated once at startup in `app/_layout.tsx` (same place `loadAuth()` already runs).
- `mobile/src/hooks/use-network-status.ts` — thin `NetInfo` wrapper (`useNetworkStatus()` hook + a one-shot `getIsOffline()`).
- `mobile/src/lib/uploadPhoto.ts` — the `FileSystem.uploadAsync` + presigned-URL upload logic, extracted out of `use-photo-upload.ts` so both the live photo picker and the offline sync engine call the exact same upload code.
- `mobile/src/hooks/use-offline-sync.ts` — the sync engine. Mounted once in `(contractor)/_layout.tsx` (not the root layout — this only needs to run where an authenticated contractor session and the create mutations exist). Runs on mount (covers "queued last session, app reopened already online") and on every offline→online transition; walks `queued`/`failed` items in order, uploads any pending photos, calls the matching create mutation, marks `synced` (removed from the queue) or `failed` — one item's failure never blocks the rest.
- `mobile/src/components/queued-chip.tsx`, `queued-request-card.tsx`, `offline-banner.tsx` — new UI for queued items (amber "QUEUED"/"SYNCING…" or rust "SYNC FAILED", with Retry/Delete on a failed item) and a small "You're offline — N queued" banner.

**Changed, and why — a real architectural gap found while building, not scope creep:** `PhotoPicker`'s `onChange` only ever emitted already-uploaded `objectUrls` — a photo picked offline (`objectUrl: null`) was silently invisible to the parent form's submit payload. Fixed by adding a new `onPendingChange` callback to `PhotoPicker` (`mobile/src/components/photo-picker.tsx`) carrying local-only photos through, and threading a new `pendingPhotos` field through `WorkDoneFormValues`/`GrnFormValues` (`work-done-request-form.tsx`, `grn-form.tsx`) and into the three `NewX` submit handlers (`(contractor)/request/[type]/new.tsx`). `use-photo-upload.ts` itself now checks `useNetworkStatus()` before attempting an upload — offline, a picked photo is stored with `pendingOffline: true` and no error shown (expected, not a failure).

**Not done, by design:**
- Edit/cancel/resubmit and all supervisor actions — still require connectivity, no behavior change.
- A client-side idempotency key guarding against double-submission if the app crashes between "server accepted" and "queue item marked synced" — a real but rare (sub-second window) edge case, flagged as an accepted limitation rather than solved (would need a small backend de-dupe change, out of scope for a mobile-only phase).
- No automated tests — matches every prior mobile phase (no test framework exists in `mobile/`).

**Manual test plan for your device pass:** enable airplane mode → submit a Work Done Request with 2 photos → confirm it appears at the top of the Work Done tab with a "QUEUED" chip, no error, and the offline banner shows "1 request queued" → disable airplane mode → confirm the sync engine picks it up with no user action, the photos upload, the request POSTs, and the card is replaced by the real server row with a "PENDING" chip. Separately: queue a request, stop the backend dev server, re-enable connectivity, confirm the item lands in a `failed` state with a visible reason and a working Retry button once the backend is back up. Also spot-check Demand (no photos) and GRN (photos + optional linked Demand) the same way.

### Phase 8 — Android build (EAS) — configured (2026-12-08), committed (`22155ed`), build queued

**EAS project linked:** you created a project on the Expo dashboard and ran `npx eas-cli login` + `npx eas-cli init --id 12e75874-b015-4220-9b11-67eee89facd0` from inside `mobile/` yourself (the login step needs your own credentials — I can't do it). That wrote `extra.eas.projectId`, renamed `slug` to `site-ledger` (to match the dashboard project), added `owner: "t-rex-team"`, and auto-added `READ_EXTERNAL_STORAGE`/`WRITE_EXTERNAL_STORAGE`/`INTERNET` Android permissions (expected, inferred from the installed packages — `expo-file-system` and all network calls). Reviewed the full diff with you before proceeding.

**Real app icon/logo, built this session (your call — you asked me to create it rather than wait for an asset from you):** derived from the existing brand mark already used on web and the mobile login screen (`frontend/components/logo.tsx` — navy rounded square, white clipboard, amber clip, amber dot), not a new design. Generated via `sharp` (rasterizing hand-written SVG matching that component's exact shapes/colors — no new tool installed, `sharp` already existed in `frontend/node_modules`, required by absolute path since this is mobile's asset pipeline):
- `icon.png` (1024×1024) — the full mark, matches the brand's existing rounded-square tile treatment.
- `android-icon-foreground.png` (512×512, transparent) + `android-icon-background.png` (512×512, flat `#1B3A5C` navy) — Android's adaptive icon, split into layers per Android's convention. The foreground glyph is deliberately scaled/centered to ~56% of the canvas (well inside the ~66% "safe zone" Android's circular/squircle launcher masks reveal) so it isn't clipped on any launcher shape — verified by compositing foreground over background locally and visually checking the result.
- `android-icon-monochrome.png` (432×432) — solid-white silhouette of the same glyph, transparent elsewhere, for Android 13+ themed icons (the OS re-tints this from the alpha channel; internal detail is necessarily lost in a single-color silhouette, which is expected/standard for this icon type).
- `splash-icon.png` (320×320) and `favicon.png` (48×48, web-only/unused but kept consistent) — the full mark again.
- `app.json`: `android.adaptiveIcon.backgroundColor` updated from the placeholder `#E6F4FE` to brand navy `#1B3A5C`; `expo-splash-screen`'s `backgroundColor` updated from the placeholder `#208AEF` to brand paper `#F6F5F1`. This closes the open item flagged back in the Phase 3 UI fix ("no real SiteLedger logo/icon asset").

**`eas.json`** (new): one `production` build profile — `distribution: "internal"` (direct-install artifact, not a Play Store submission), `android.buildType: "apk"` (matches the working rules: "Built as an APK," not an AAB), `env.EXPO_PUBLIC_API_URL` pointed at the real deployed backend, `https://site-ledger-backend-47jc.onrender.com` (you provided this URL; I verified it's live and the real backend — not a placeholder — by curling it: a cold-start timeout on the first request, confirming the Render free-tier service to spin up, then a successful `POST /auth/login` against the seeded admin account on the retry). `cli.appVersionSource: "remote"` lets EAS auto-manage the Android `versionCode` per build rather than needing manual bumps in `app.json` each time.

**Build queued** (you asked me to run it): `npx eas-cli build --platform android --profile production --no-wait` — logs/status at `https://expo.dev/accounts/t-rex-team/projects/site-ledger/builds/7c66c953-8f55-4e9b-9552-6578a82b0697`. Not waited-on synchronously (cloud build takes a while); check that URL or `eas build:list` for completion, then download the APK from there to install directly on an Android device (enabling "install unknown apps" for whichever app you download it through, same as any sideloaded APK).

**Committed** (`22155ed`, `mobile/` only): `app.json`, `eas.json`, the regenerated icon/splash assets.
