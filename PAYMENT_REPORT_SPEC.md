# Vendor Payment Report

## Feature Specification — v1.0

*Status: Draft — awaiting your review before any code is written.*

---

## 1. Problem

Today, checking "who got paid" means opening each vendor's ledger one at a time
(`Vendor Payments` page → pick a vendor → scroll the transaction history). There
is no single screen that answers *"which vendors were paid, when, how much, and
what's the total"* across all vendors at once.

You asked for two things:

1. A **payment report** — who was paid, not a full ledger (ledger shows every
   transaction type: invoice/bill approvals, advances, payments, reversals;
   this report shows **payments only**).
2. A **start date / end date filter** — pick a range, see every vendor paid in
   that range and the total paid to each.

## 2. What this does NOT change

- No change to `VendorTransaction`, `BalanceService`, the Pay/Advance/Reverse
  actions, or any existing ledger/statement screen. This is a new, **read-only**
  report built on top of existing data — additive only, no migration needed.
- The existing per-vendor ledger page (`Vendor Payments`) stays exactly as is.

## 3. Proposed report

A new page/tab under **Reports** (next to the existing combined invoice/bill
report), e.g. **Reports → Vendor Payments**.

**Filters:**
- Start date / end date (reusing the existing date-range-picker-with-presets
  pattern from the current Reports page — Today / This Week / This Month /
  Custom).
- Optional: single vendor (default: all vendors).

**Summary table** (one row per vendor, for the selected range):

| Vendor | # Payments | Total Paid | Last Payment Date |
|---|---|---|---|
| ABC Steel | 4 | 1,250,000 | 2026-12-10 |
| XYZ Traders | 2 | 400,000 | 2026-12-05 |
| **Grand total** | 6 | **1,650,000** | |

**Detail table** (click a vendor row, or shown below the summary): every
individual payment in range — date, amount, payment method, reference note,
who recorded it.

**Export:** an Excel download of the same data, mirroring how the existing
combined report downloads (`GET /reports/combined`).

## 4. Backend (additive only)

New endpoint(s) in `backend/src/reports/`, same `@Roles('admin','accountant')`
guard as the existing reports controller:

- `GET /reports/vendor-payments?dateFrom=&dateTo=&vendorId=` → JSON, for the
  on-screen table (summary rows + detail rows).
- Reuses the existing date-range pattern already in `generateCombinedReport`
  (`createdAt: { gte: dateFrom, lte: dateTo-end-of-day }`) and the
  cross-vendor pattern already in `generateAllVendorsBalanceReport` (query all
  vendors, batch the related data).
- Query source: `VendorTransaction` where `type: 'VENDOR_PAYMENT'` (see open
  question #1 below on whether reversed payments should be excluded from the
  totals).
- An Excel-export variant of the same query, matching the existing
  `/reports/combined` download pattern.

No schema change — `VendorTransaction` already has everything needed
(`vendorId`, `amount`, `paymentMethod`, `paymentRef`, `createdAt`,
`performedById`).

## 5. Decisions (confirmed)

1. **Reversed payments:** excluded from totals and from the detail list — a
   reversed payment is not a delivered payment, so it shouldn't count.
2. **Contractors:** out of scope for this version — **vendors only**.
   Contractor payments can be a follow-up report later if needed.
3. **Default range:** when no dates are picked, defaults to **this month**
   (same preset convention as the existing Reports page).
4. **Excel export:** included from day one — a download button next to the
   on-screen table, matching the existing `/reports/combined` export pattern.

**Status: approved — starting Phase 1 (backend).**
