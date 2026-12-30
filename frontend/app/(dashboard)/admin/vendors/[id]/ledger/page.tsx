'use client';
import { useState, useEffect } from 'react';
import { use } from 'react';
import Link from 'next/link';
import {
  useGetVendorTransactionsQuery,
  useReverseVendorTransactionMutation,
  VendorTransaction,
} from '@/lib/api/vendorsApi';
import { getToken } from '@/lib/auth';
import {
  Button, Input, Modal,
  Table, THead, TBody, Th, Tr, Td, TableEmpty, TableLoading,
  PageHeader, Pagination, NativeSelect,
} from '@/components/ui';
import { ArrowLeft, RotateCcw, Eye, Download } from 'lucide-react';
import { toast } from 'sonner';
import { DatePreset, DATE_PRESETS_WITH_ALL, getPresetDateRange } from '@/lib/report-date-presets';

function fmt(n: number) {
  return `Rs. ${n.toLocaleString()}`;
}

const TYPE_LABELS: Record<string, string> = {
  ADVANCE_GIVEN:    'Advance Given',
  INVOICE_APPROVED: 'Invoice Approved',
  BILL_APPROVED:    'Bill Approved',
  ADVANCE_APPLIED:  'Advance Applied',
  VENDOR_PAYMENT:   'Vendor Payment',
  REVERSAL:         'Reversal',
};

const TYPE_COLORS: Record<string, { bg: string; color: string }> = {
  ADVANCE_GIVEN:    { bg: '#edf7f2', color: '#1e6e49' },
  INVOICE_APPROVED: { bg: '#e8f0fc', color: '#1b3a7a' },
  BILL_APPROVED:    { bg: '#ede8fc', color: '#4a1b7a' },
  ADVANCE_APPLIED:  { bg: '#e8f7fc', color: '#1b5e7a' },
  VENDOR_PAYMENT:   { bg: '#fff3cd', color: '#856404' },
  REVERSAL:         { bg: '#fde8e8', color: '#9b1c1c' },
};

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH:               'Cash',
  BANK_TRANSFER:      'Bank Transfer',
  CHEQUE:             'Cheque',
  JAZZCASH_EASYPAISA: 'JazzCash / EasyPaisa',
};

function docRef(txn: VendorTransaction) {
  if (txn.invoice) return `INV-${String(txn.invoice.invoiceNumber).padStart(5, '0')}`;
  if (txn.bill) return `BILL-${String(txn.bill.billNumber).padStart(5, '0')}`;
  return '—';
}

/* Download-only: the document number carries the type, e.g. "INV-00030 Approved",
   so the Details column never has to repeat it. Rows with no linked document
   (or whose invoice was later deleted) fall back to the plain type label. */
function transactionTypeLabel(t: VendorTransaction): string {
  const label = TYPE_LABELS[t.type] ?? t.type;
  if (t.invoice) return `INV-${String(t.invoice.invoiceNumber).padStart(5, '0')} Approved`;
  if (t.bill)    return `BILL-${String(t.bill.billNumber).padStart(5, '0')} Approved`;
  return label;
}

/* What this transaction was actually for, as one readable sentence.
   Invoice/bill rows get their real task + quantity; payment and advance rows
   fall back to whatever free text was recorded. */
function describeTransaction(t: VendorTransaction): string {
  const parts: string[] = [];
  // some task names / units carry stray whitespace from data entry
  const clean = (s?: string | null) => (s ?? '').trim();
  const qtyOf = (quantity?: string | null, unit?: string | null) => {
    if (quantity == null) return '';
    const u = clean(unit);
    return u ? `${quantity} ${u}` : `${quantity}`;
  };

  if (t.invoice) {
    // the invoice number already appears in the Type column
    const task = clean(t.invoice.task?.name ?? t.invoice.customTaskName);
    const qty  = qtyOf(t.invoice.quantity, t.invoice.unit);
    if (task) parts.push(qty ? `${task} - ${qty}` : task);
    else if (qty) parts.push(qty);
    if (clean(t.invoice.description)) parts.push(clean(t.invoice.description));
  } else if (t.bill) {
    const items = (t.bill.lineItems ?? [])
      .map((li) => {
        const name = clean(li.task?.name ?? li.customTaskName) || 'Item';
        return `${name} (${qtyOf(li.quantity, li.unit)})`;
      })
      .join(', ');
    if (items) parts.push(items);
    if (clean(t.bill.description)) parts.push(clean(t.bill.description));
  } else if (t.type === 'REVERSAL') {
    const r = t.reverses;
    const target = r?.invoice
      ? `INV-${String(r.invoice.invoiceNumber).padStart(5, '0')}`
      : r?.bill
      ? `BILL-${String(r.bill.billNumber).padStart(5, '0')}`
      : r
      ? (TYPE_LABELS[r.type] ?? r.type)
      : '';
    parts.push(target ? `Reverses ${target}` : 'Reversal');
  }

  if (t.type === 'VENDOR_PAYMENT') {
    const method = t.paymentMethod ? (PAYMENT_METHOD_LABELS[t.paymentMethod] ?? t.paymentMethod) : '';
    if (method) parts.push(t.paymentRef ? `${method} ${t.paymentRef}` : method);
    else if (t.paymentRef) parts.push(t.paymentRef);
    if (clean(t.invoiceReferenceNote)) parts.push(clean(t.invoiceReferenceNote));
  }

  // on a reversal, notes hold the reason the user typed -- label it so free
  // text like "error" doesn't read as a system message
  if (clean(t.notes)) {
    parts.push(t.type === 'REVERSAL' ? `Reason: ${clean(t.notes)}` : clean(t.notes));
  }

  // ASCII-only separator: Excel mangles non-ASCII punctuation in CSV
  return parts.join(' | ');
}

export default function VendorLedgerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [page, setPage] = useState(1);
  // period filter -- drives the table and pre-fills the download modal
  const [filterPreset, setFilterPreset] = useState<DatePreset>('all');
  const [filterFrom,   setFilterFrom]   = useState('');
  const [filterTo,     setFilterTo]     = useState('');
  const activeRange = filterPreset !== 'all' && filterFrom && filterTo
    ? { dateFrom: filterFrom, dateTo: filterTo }
    : {};

  const { data, isFetching } = useGetVendorTransactionsQuery({ id, page, ...activeRange });
  const [reverseTransaction, { isLoading: reversing }] = useReverseVendorTransactionMutation();

  // Changing the filter makes a new cache key, so `data` is briefly undefined.
  // Hold the last result so the table swaps in place instead of flashing a
  // full-page loader on every filter change.
  const [lastData, setLastData] = useState<typeof data>(undefined);
  useEffect(() => { if (data) setLastData(data); }, [data]);
  // never carry one vendor's rows over into another vendor's page
  useEffect(() => { setLastData(undefined); }, [id]);
  const view = data ?? lastData;

  function chooseFilterPreset(p: DatePreset) {
    setFilterPreset(p);
    setPage(1);
    if (p !== 'custom') {
      const { from, to } = getPresetDateRange(p);
      setFilterFrom(from);
      setFilterTo(to);
    }
  }

  const [reverseTarget, setReverseTarget] = useState<VendorTransaction | null>(null);
  const [reverseReason, setReverseReason] = useState('');
  const [viewTarget,    setViewTarget]    = useState<VendorTransaction | null>(null);
  const [downloading,   setDownloading]   = useState(false);

  // download date range (the ledger table itself is never filtered)
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [preset,       setPreset]       = useState<DatePreset>('all');
  const [dateFrom,     setDateFrom]     = useState('');
  const [dateTo,       setDateTo]       = useState('');

  // start from whatever the page is already showing, so the download matches
  // the rows on screen unless the user deliberately changes it here
  function openDownload() {
    setPreset(filterPreset);
    setDateFrom(filterFrom);
    setDateTo(filterTo);
    setDownloadOpen(true);
  }

  function choosePreset(p: DatePreset) {
    setPreset(p);
    if (p !== 'custom') {
      const { from, to } = getPresetDateRange(p);
      setDateFrom(from);
      setDateTo(to);
    }
  }

  const canDownload = preset === 'all' || (!!dateFrom && !!dateTo);

  async function handleDownload() {
    setDownloading(true);
    try {
      const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
      const qs = new URLSearchParams({ limit: '9999' });
      if (preset !== 'all' && dateFrom) qs.set('dateFrom', dateFrom);
      if (preset !== 'all' && dateTo)   qs.set('dateTo',   dateTo);
      const res = await fetch(`${base}/vendors/${id}/transactions?${qs}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      const json: { data: VendorTransaction[]; summary: typeof summary } = await res.json();
      const rows = json.data;
      const vendorName = json.summary?.vendorName ?? 'Vendor';

      const csvRows = [
        ['Date', 'Type', 'Details', 'Amount (PKR)', 'Outstanding After (PKR)', 'Advance After (PKR)', 'Recorded By'],
        ...rows.map((t) => {
          const isReversal = t.type === 'REVERSAL';
          const amountStr = isReversal ? `-${Number(t.amount).toFixed(2)}` : Number(t.amount).toFixed(2);
          return [
            new Date(t.createdAt).toLocaleDateString(),
            transactionTypeLabel(t),
            describeTransaction(t),
            amountStr,
            Number(t.outstandingAfter).toFixed(2),
            Number(t.advanceAfter).toFixed(2),
            t.performedBy?.name ?? '',
          ].map((v) => `"${String(v).replace(/"/g, '""')}"`);
        }),
      ];

      const csv = csvRows.map((r) => r.join(',')).join('\n');
      // BOM: without it Excel reads the file as Mac Roman and mangles any
      // non-ASCII character in vendor names, task names or notes
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const rangePart = preset === 'all' ? 'All-Time' : `${dateFrom}_to_${dateTo}`;
      a.download = `${vendorName.replace(/\s+/g, '_')}_Ledger_${rangePart}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      setDownloadOpen(false);
    } finally {
      setDownloading(false);
    }
  }

  const transactions = view?.data ?? [];
  const summary = view?.summary;
  const total = view?.total ?? 0;

  async function handleReverse(e: React.FormEvent) {
    e.preventDefault();
    if (!reverseTarget) return;
    try {
      await reverseTransaction({ txnId: reverseTarget.id, reason: reverseReason }).unwrap();
      toast.success('Transaction reversed successfully.');
      setReverseTarget(null);
      setReverseReason('');
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to reverse transaction.');
    }
  }

  return (
    <div>
      <PageHeader
        title={summary ? summary.vendorName : 'Vendor Ledger'}
        subtitle="Transaction Ledger"
        leading={
          <Link href="/admin/vendors" aria-label="Back to Vendors">
            <Button variant="ghost" size="sm">
              <ArrowLeft size={18} />
            </Button>
          </Link>
        }
        action={
          <div className="flex items-center gap-2">
            <NativeSelect
              value={filterPreset}
              onChange={(v) => chooseFilterPreset(v as DatePreset)}
              options={DATE_PRESETS_WITH_ALL}
            />
            {filterPreset !== 'all' && (
              <>
                <input
                  type="date"
                  className="sl-input"
                  style={{ width: 150 }}
                  value={filterFrom}
                  onChange={(e) => { setFilterPreset('custom'); setPage(1); setFilterFrom(e.target.value); }}
                />
                <input
                  type="date"
                  className="sl-input"
                  style={{ width: 150 }}
                  value={filterTo}
                  onChange={(e) => { setFilterPreset('custom'); setPage(1); setFilterTo(e.target.value); }}
                />
              </>
            )}
            <Button onClick={openDownload}>
              <Download size={15} /> Download Report
            </Button>
          </div>
        }
      />

      {/* Summary cards */}
      {summary && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          {[
            { label: 'Outstanding Balance', value: summary.outstandingBalance, color: summary.outstandingBalance > 0 ? 'var(--rust)' : 'var(--navy)' },
            { label: 'Advance Balance', value: summary.advanceBalance, color: summary.advanceBalance > 0 ? '#1e6e49' : 'var(--navy)' },
            { label: 'Net Payable', value: summary.netPayable, color: summary.netPayable > 0 ? 'var(--rust)' : summary.netPayable < 0 ? '#1e6e49' : 'var(--navy)' },
          ].map(({ label, value, color }) => (
            <div
              key={label}
              className="rounded-xl p-4"
              style={{ background: 'white', border: '1px solid var(--border)' }}
            >
              <p className="text-xs mb-1" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>{label}</p>
              <p className="text-xl font-semibold font-ledger" style={{ color }}>
                {value < 0 ? `−${fmt(Math.abs(value))}` : fmt(value)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* first load blanks the page; later fetches keep the layout and show
          the same spinner over the top so the list never jumps */}
      {!view && isFetching ? (
        <TableLoading />
      ) : (
        <div style={{ position: 'relative' }}>
          {isFetching && (
            <div
              className="flex flex-col items-center justify-center gap-3"
              style={{
                position: 'absolute', inset: 0, zIndex: 10, borderRadius: 12,
                background: 'rgba(246,245,241,0.75)',
              }}
            >
              <svg className="animate-spin" width="32" height="32" viewBox="0 0 32 32" fill="none">
                <circle cx="16" cy="16" r="13" stroke="var(--border)" strokeWidth="3" />
                <path d="M16 3a13 13 0 0 1 13 13" stroke="var(--navy)" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading…</p>
            </div>
          )}
          {transactions.length === 0 ? (
            <TableEmpty
              message={
                filterPreset === 'all'
                  ? 'No transactions yet.'
                  : 'No transactions in the selected period.'
              }
            />
          ) : (
        <Table>
          <THead>
            <tr>
              <Th>Date</Th>
              <Th>Type</Th>
              <Th>Amount</Th>
              <Th>Performed By</Th>
              <Th right />
            </tr>
          </THead>
          <TBody>
            {transactions.map((txn) => {
              const typeStyle       = TYPE_COLORS[txn.type] ?? { bg: '#f2f2f2', color: '#888' };
              const alreadyReversed = (txn.reversedBy?.length ?? 0) > 0;
              const isReversal      = txn.type === 'REVERSAL';

              return (
                <Tr key={txn.id}>
                  <Td muted>{new Date(txn.createdAt).toLocaleDateString()}</Td>
                  <Td>
                    <span
                      className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold"
                      style={{ background: typeStyle.bg, color: typeStyle.color, whiteSpace: 'nowrap', fontSize: 11 }}
                    >
                      {TYPE_LABELS[txn.type] ?? txn.type}
                    </span>
                    {alreadyReversed && (
                      <p className="text-xs mt-0.5" style={{ color: '#9b1c1c' }}>reversed</p>
                    )}
                  </Td>
                  <Td mono bold>
                    <span style={{ color: isReversal ? '#9b1c1c' : undefined }}>
                      {isReversal ? `−${fmt(Number(txn.amount))}` : fmt(Number(txn.amount))}
                    </span>
                  </Td>
                  <Td muted>{txn.performedBy?.name ?? '—'}</Td>
                  <Td right>
                    <div className="flex gap-2 justify-end">
                      <Button size="sm" variant="ghost" onClick={() => setViewTarget(txn)}>
                        <Eye size={13} /> View
                      </Button>
                      {!isReversal && !alreadyReversed && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setReverseTarget(txn); setReverseReason(''); }}
                          style={{ color: 'var(--rust)' }}
                        >
                          <RotateCcw size={12} /> Reverse
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </TBody>
        </Table>
          )}
        </div>
      )}
      <Pagination page={page} total={total} limit={20} onChange={setPage} />

      {/* View Transaction Modal */}
      <Modal
        open={!!viewTarget}
        onClose={() => setViewTarget(null)}
        title="Transaction Detail"
        subtitle={viewTarget ? `${TYPE_LABELS[viewTarget.type] ?? viewTarget.type} · ${new Date(viewTarget.createdAt).toLocaleDateString()}` : undefined}
      >
        {viewTarget && (() => {
          const isReversal      = viewTarget.type === 'REVERSAL';
          const isVendorPayment = viewTarget.type === 'VENDOR_PAYMENT';
          const alreadyReversed = (viewTarget.reversedBy?.length ?? 0) > 0;
          const typeStyle       = TYPE_COLORS[viewTarget.type] ?? { bg: '#f2f2f2', color: '#888' };
          const rows: { label: string; value: React.ReactNode }[] = [
            {
              label: 'Type',
              value: (
                <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: typeStyle.bg, color: typeStyle.color, whiteSpace: 'nowrap' }}>
                  {TYPE_LABELS[viewTarget.type] ?? viewTarget.type}
                </span>
              ),
            },
            { label: 'Amount',            value: <span className="font-semibold font-mono" style={{ color: isReversal ? '#9b1c1c' : 'var(--navy)' }}>{isReversal ? `−${fmt(Number(viewTarget.amount))}` : fmt(Number(viewTarget.amount))}</span> },
            { label: 'Document',          value: docRef(viewTarget) },
            { label: 'Outstanding After', value: <span className="font-mono">{fmt(Number(viewTarget.outstandingAfter))}</span> },
            { label: 'Advance After',     value: <span className="font-mono">{fmt(Number(viewTarget.advanceAfter))}</span> },
            ...(isVendorPayment && viewTarget.paymentMethod ? [{
              label: 'Payment Method',
              value: <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold" style={{ background: '#fff3cd', color: '#856404' }}>{PAYMENT_METHOD_LABELS[viewTarget.paymentMethod] ?? viewTarget.paymentMethod}</span>,
            }] : []),
            ...(isVendorPayment && viewTarget.paymentRef           ? [{ label: 'Payment Ref',    value: <span className="font-mono">{viewTarget.paymentRef}</span> }] : []),
            ...(isVendorPayment && viewTarget.invoiceReferenceNote ? [{ label: 'Reference Note', value: viewTarget.invoiceReferenceNote }] : []),
            ...(viewTarget.notes && !viewTarget.paymentRef         ? [{ label: 'Notes',          value: viewTarget.notes }] : []),
            { label: 'Performed By',      value: viewTarget.performedBy?.name ?? '—' },
            ...(isReversal && viewTarget.reverses ? [{ label: 'Reverses', value: viewTarget.reverses.type.replace(/_/g, ' ') }] : []),
            ...(alreadyReversed ? [{ label: 'Status', value: <span style={{ color: '#9b1c1c', fontWeight: 600 }}>Reversed</span> }] : []),
          ];
          return (
            <div className="space-y-0 divide-y" style={{ borderTop: '1px solid var(--border)' }}>
              {rows.map(({ label, value }) => (
                <div key={label} className="flex items-center justify-between py-2.5 gap-4">
                  <span className="text-sm shrink-0" style={{ color: 'var(--text-muted)', minWidth: 140 }}>{label}</span>
                  <span className="text-sm text-right" style={{ color: 'var(--navy)' }}>{value}</span>
                </div>
              ))}
            </div>
          );
        })()}
      </Modal>

      {/* Reverse Modal */}
      <Modal
        open={!!reverseTarget}
        onClose={() => setReverseTarget(null)}
        title="Reverse Transaction"
        subtitle={reverseTarget ? `${TYPE_LABELS[reverseTarget.type] ?? reverseTarget.type} · ${fmt(Number(reverseTarget.amount))}` : undefined}
      >
        <form onSubmit={handleReverse} className="space-y-3">
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            This will create an offsetting transaction that cancels the effect of the original. The original transaction is preserved for audit purposes.
          </p>
          <Input
            label="Reason for reversal"
            required
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            placeholder="e.g. Wrong amount entered"
          />
          <div className="flex gap-3 justify-end pt-1">
            <Button type="button" variant="outline" onClick={() => setReverseTarget(null)}>Cancel</Button>
            <Button
              type="submit"
              loading={reversing}
              disabled={!reverseReason}
              style={{ background: 'var(--rust)', color: 'white' }}
            >
              {reversing ? 'Reversing…' : 'Confirm Reversal'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Download date range */}
      <Modal
        open={downloadOpen}
        onClose={() => setDownloadOpen(false)}
        title="Download Ledger"
        subtitle={summary ? `${summary.vendorName} · ${total} transaction${total === 1 ? '' : 's'} on record` : undefined}
      >
        <div className="space-y-4">
          {summary && (
            <div
              className="grid grid-cols-3 gap-3 rounded-lg px-4 py-3"
              style={{ background: 'var(--paper)', border: '1px solid var(--border)' }}
            >
              {[
                { label: 'Outstanding', value: fmt(summary.outstandingBalance) },
                { label: 'Advance',     value: fmt(summary.advanceBalance) },
                { label: 'Net Payable', value: fmt(summary.netPayable) },
              ].map((s) => (
                <div key={s.label}>
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>{s.label}</p>
                  <p className="text-sm font-semibold" style={{ color: 'var(--navy)' }}>{s.value}</p>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
            Period
          </p>

          <div className="flex gap-2 flex-wrap">
            {DATE_PRESETS_WITH_ALL.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => choosePreset(p.value)}
                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer"
                style={{
                  background: preset === p.value ? 'var(--navy)' : 'var(--paper)',
                  color:      preset === p.value ? '#fff'        : 'var(--text-secondary)',
                  border:     `1.5px solid ${preset === p.value ? 'var(--navy)' : 'var(--border)'}`,
                }}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset !== 'all' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  From
                </label>
                <input
                  type="date"
                  className="sl-input"
                  value={dateFrom}
                  onChange={(e) => { setPreset('custom'); setDateFrom(e.target.value); }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  To
                </label>
                <input
                  type="date"
                  className="sl-input"
                  value={dateTo}
                  onChange={(e) => { setPreset('custom'); setDateTo(e.target.value); }}
                />
              </div>
            </div>
          )}

          <p className="text-xs pt-1" style={{ color: 'var(--text-muted)', borderTop: '1px solid var(--border)' }}>
            {summary?.vendorName ?? 'Vendor'}
            {preset === 'all'
              ? ' · All time'
              : dateFrom && dateTo
              ? ` · ${dateFrom} → ${dateTo}`
              : ' · pick a start and end date'}
            {' · CSV'}
          </p>

          <div className="flex gap-3 justify-end pt-1">
            <Button type="button" variant="outline" onClick={() => setDownloadOpen(false)}>Cancel</Button>
            <Button onClick={handleDownload} loading={downloading} disabled={!canDownload || downloading}>
              <Download size={14} />
              {downloading ? 'Preparing…' : 'Download'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
