'use client';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button, PageHeader, Table, THead, TBody, Th, Tr, Td, TableEmpty, TableLoading, Pagination } from '@/components/ui';
import { ClearableSelect } from '@/components/report-download';
import { getToken } from '@/lib/auth';
import { DatePreset, DATE_PRESETS, getPresetDateRange } from '@/lib/report-date-presets';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash', BANK_TRANSFER: 'Bank Transfer', CHEQUE: 'Cheque', JAZZCASH_EASYPAISA: 'JazzCash / EasyPaisa',
};

function fmt(n: number) {
  return `Rs. ${n.toLocaleString()}`;
}

const PAGE_SIZE = 20;

type VendorOption = { id: string; name: string };

type ReportView = 'by-vendor' | 'individual';

const VIEWS: { value: ReportView; label: string }[] = [
  { value: 'by-vendor',  label: 'Paid by Vendor' },
  { value: 'individual', label: 'Individual Payments' },
];

type VendorPaymentSummaryRow = {
  vendorId: string;
  vendorName: string;
  paymentCount: number;
  totalPaid: number;
  lastPaymentDate: string;
};

type VendorPaymentRow = {
  id: string;
  vendorId: string;
  vendorName: string;
  amount: number;
  paymentMethod: string | null;
  paymentRef: string | null;
  notes: string | null;
  performedByName: string;
  createdAt: string;
};

type VendorPaymentsReportData = {
  dateFrom: string | null;
  dateTo: string | null;
  grandTotal: number;
  totalCount: number;
  summary: VendorPaymentSummaryRow[];
  payments: VendorPaymentRow[];
};

export function VendorPaymentsReport() {
  const [view, setView]           = useState<ReportView>('by-vendor');
  const [page, setPage]           = useState(1);
  const [vendorId, setVendorId]   = useState('');
  const [vendors, setVendors]     = useState<VendorOption[]>([]);
  const [preset, setPreset]       = useState<DatePreset>('monthly');
  const [dateFrom, setDateFrom]   = useState('');
  const [dateTo, setDateTo]       = useState('');
  const [report, setReport]       = useState<VendorPaymentsReportData | null>(null);
  const [loading, setLoading]     = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError]         = useState('');

  useEffect(() => {
    if (preset !== 'custom') {
      const { from, to } = getPresetDateRange(preset);
      setDateFrom(from);
      setDateTo(to);
    }
  }, [preset]);

  useEffect(() => {
    async function loadVendors() {
      const res = await fetch(`${API_URL}/reports/vendors`, { headers: { Authorization: `Bearer ${getToken()}` } });
      setVendors(await res.json());
    }
    loadVendors();
  }, []);

  function buildParams() {
    const params = new URLSearchParams();
    if (vendorId) params.set('vendorId', vendorId);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo)   params.set('dateTo', dateTo);
    return params;
  }

  useEffect(() => {
    setPage(1);
  }, [vendorId, dateFrom, dateTo, view]);

  useEffect(() => {
    async function loadReport() {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(`${API_URL}/reports/vendor-payments?${buildParams()}`, {
          headers: { Authorization: `Bearer ${getToken()}` },
        });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setError(body?.message ?? 'Failed to load report.');
          setReport(null);
          return;
        }
        setReport(await res.json());
      } catch {
        setError('Failed to load report.');
        setReport(null);
      } finally {
        setLoading(false);
      }
    }
    loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vendorId, dateFrom, dateTo]);

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await fetch(`${API_URL}/reports/vendor-payments/export?${buildParams()}`, {
        headers: { Authorization: `Bearer ${getToken()}` },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `vendor-payments-report-${dateFrom || 'all'}-to-${dateTo || 'all'}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  const vendorOptions = vendors.map((v) => ({ value: v.id, label: v.name }));

  return (
    <div>
      <PageHeader
        title="Vendor Payments"
        subtitle="See which vendors were paid, how much, and when"
      />

      <div className="space-y-6">
        <div className="card p-7">
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4" style={{ maxWidth: 560 }}>
            <ClearableSelect
              label="Vendor"
              value={vendorId}
              onChange={setVendorId}
              options={vendorOptions}
              placeholder="All vendors"
            />
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: 'var(--text-muted)' }}>
              Date Range
            </p>
            <div className="flex gap-2 flex-wrap mb-4">
              {DATE_PRESETS.map((p) => (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setPreset(p.value)}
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
            <div className="grid grid-cols-2 gap-3" style={{ maxWidth: 400 }}>
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>From</label>
                <input
                  type="date" className="sl-input" value={dateFrom}
                  onChange={(e) => { setPreset('custom'); setDateFrom(e.target.value); }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)' }}>To</label>
                <input
                  type="date" className="sl-input" value={dateTo}
                  onChange={(e) => { setPreset('custom'); setDateTo(e.target.value); }}
                />
              </div>
            </div>
          </div>

          {error && (
            <p className="text-sm rounded-lg px-3 py-2" style={{ background: '#fdf0ed', color: 'var(--rust)' }}>
              {error}
            </p>
          )}

          <div className="flex items-center justify-between gap-6 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {vendorId ? vendors.find((v) => v.id === vendorId)?.name : 'All vendors'}
              {dateFrom && ` · ${dateFrom} → ${dateTo}`}
            </p>
            <Button onClick={handleDownload} disabled={downloading || loading} loading={downloading}>
              <Download size={14} />
              {downloading ? 'Generating…' : 'Download Excel'}
            </Button>
          </div>
        </div>
      </div>

      {loading ? (
        <TableLoading />
      ) : !report || report.summary.length === 0 ? (
        <TableEmpty message="No payments found for the selected filters." />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: 'Vendors Paid', value: report.summary.length.toLocaleString() },
              { label: 'Total Payments', value: report.totalCount.toLocaleString() },
              { label: 'Total Paid', value: fmt(report.grandTotal) },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-xl p-4" style={{ background: 'white', border: '1px solid var(--border)' }}>
                <p className="text-xs mb-1" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>{label}</p>
                <p className="text-xl font-semibold font-ledger" style={{ color: 'var(--navy)' }}>{value}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            {VIEWS.map((v) => (
              <button
                key={v.value}
                type="button"
                onClick={() => setView(v.value)}
                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all cursor-pointer"
                style={{
                  background: view === v.value ? 'var(--navy)' : 'var(--paper)',
                  color:      view === v.value ? '#fff'        : 'var(--text-secondary)',
                  border:     `1.5px solid ${view === v.value ? 'var(--navy)' : 'var(--border)'}`,
                }}
              >
                {v.label}
              </button>
            ))}
          </div>

          {view === 'by-vendor' ? (
            <>
              <Table>
                <THead>
                  <tr>
                    <Th>Vendor</Th>
                    <Th># Payments</Th>
                    <Th>Total Paid</Th>
                    <Th>Last Payment</Th>
                  </tr>
                </THead>
                <TBody>
                  {report.summary.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((row) => (
                    <Tr key={row.vendorId}>
                      <Td>{row.vendorName}</Td>
                      <Td muted>{row.paymentCount}</Td>
                      <Td mono bold>{fmt(row.totalPaid)}</Td>
                      <Td muted>{new Date(row.lastPaymentDate).toLocaleDateString()}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
              <Pagination page={page} total={report.summary.length} limit={PAGE_SIZE} onChange={setPage} />
            </>
          ) : (
            <>
              <Table>
                <THead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Vendor</Th>
                    <Th>Amount</Th>
                    <Th>Method</Th>
                    <Th>Reference</Th>
                    <Th>Recorded By</Th>
                  </tr>
                </THead>
                <TBody>
                  {report.payments.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((p) => (
                    <Tr key={p.id}>
                      <Td muted>{new Date(p.createdAt).toLocaleDateString()}</Td>
                      <Td>{p.vendorName}</Td>
                      <Td mono bold>{fmt(p.amount)}</Td>
                      <Td muted>{p.paymentMethod ? (PAYMENT_METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod) : '—'}</Td>
                      <Td muted>{p.paymentRef ?? '—'}</Td>
                      <Td muted>{p.performedByName}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
              <Pagination page={page} total={report.payments.length} limit={PAGE_SIZE} onChange={setPage} />
            </>
          )}
        </>
      )}
      </div>
    </div>
  );
}
