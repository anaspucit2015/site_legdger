'use client';
import { useState } from 'react';
import {
  useGetContractorBillsQuery,
  useApproveContractorBillMutation,
  useVoidContractorBillMutation,
  useUpdateContractorBillAmountMutation,
  ContractorBill,
} from '@/lib/api/contractorBillsApi';
import { useGetContractorsQuery } from '@/lib/api/contractorsApi';
import {
  Button, Modal, Input, Textarea, SearchableSelect,
  Table, THead, TBody, Th, Tr, Td, TableLoading, TableEmpty,
  PageHeader,
} from '@/components/ui';
import { toast } from 'sonner';

type StatusFilter = 'all' | 'pending' | 'approved' | 'voided';
type Mode = 'view' | 'edit' | 'void';

function statusBadge(status: string) {
  switch (status) {
    case 'approved': return { label: 'Approved', bg: '#edf7f2', color: '#1e6e49' };
    case 'voided':   return { label: 'Voided',   bg: '#f2f2f2', color: '#888' };
    default:         return { label: 'Pending',  bg: '#fff8ec', color: '#b87a10' };
  }
}

function money(v: string) {
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function ContractorBillsPage() {
  const [contractorId, setContractorId] = useState('');
  const [status, setStatus] = useState<StatusFilter>('pending');
  const { data: contractors = [] } = useGetContractorsQuery();
  const { data: bills = [], isLoading } = useGetContractorBillsQuery({
    ...(contractorId ? { contractorId } : {}),
    ...(status !== 'all' ? { status } : {}),
  });

  const [approve, { isLoading: approving }] = useApproveContractorBillMutation();
  const [voidBill, { isLoading: voiding }] = useVoidContractorBillMutation();
  const [updateAmount, { isLoading: updating }] = useUpdateContractorBillAmountMutation();

  const [detail, setDetail] = useState<ContractorBill | null>(null);
  const [mode, setMode] = useState<Mode>('view');
  const [amountValue, setAmountValue] = useState('');
  const [voidReason, setVoidReason] = useState('');
  const [error, setError] = useState('');

  function openDetail(bill: ContractorBill) {
    setDetail(bill);
    setMode('view');
    setAmountValue(bill.totalAmount);
    setVoidReason('');
    setError('');
  }

  function closeDetail() {
    setDetail(null);
    setMode('view');
    setError('');
  }

  async function handleApprove() {
    if (!detail) return;
    try {
      await approve(detail.id).unwrap();
      toast.success('Bill approved — contractor balance updated.');
      closeDetail();
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to approve bill.');
    }
  }

  async function handleEditSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    setError('');
    try {
      await updateAmount({ id: detail.id, totalAmount: amountValue }).unwrap();
      toast.success('Bill amount updated.');
      closeDetail();
    } catch (err: any) {
      setError(err?.data?.message ?? 'Failed to update amount.');
    }
  }

  async function handleVoidSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!detail) return;
    if (!voidReason.trim()) { setError('Reason is required'); return; }
    setError('');
    try {
      await voidBill({ id: detail.id, reason: voidReason }).unwrap();
      toast.success('Bill voided — contractor balance reversed.');
      closeDetail();
    } catch (err: any) {
      setError(err?.data?.message ?? 'Failed to void bill.');
    }
  }

  const title = mode === 'edit' ? 'Edit Bill Amount' : mode === 'void' ? 'Void Bill' : 'Contractor Bill';

  return (
    <div>
      <PageHeader
        title="Contractor Bills"
        subtitle="Approve, void, or correct the amount on auto-generated contractor bills"
        action={
          <div className="flex gap-2 items-center">
            <div style={{ width: 220 }}>
              <SearchableSelect
                value={contractorId}
                onChange={setContractorId}
                options={contractors.map((c) => ({ value: c.id, label: c.name }))}
                placeholder="All contractors"
              />
            </div>
            <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--border)' }}>
              {(['all', 'pending', 'approved', 'voided'] as StatusFilter[]).map((f) => {
                const active = status === f;
                return (
                  <button
                    key={f}
                    onClick={() => setStatus(f)}
                    className="px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all cursor-pointer"
                    style={{
                      background: active ? 'white' : 'transparent',
                      color:      active ? 'var(--navy)' : 'var(--text-muted)',
                      boxShadow:  active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    {f}
                  </button>
                );
              })}
            </div>
          </div>
        }
      />

      {isLoading ? (
        <TableLoading />
      ) : bills.length === 0 ? (
        <TableEmpty message="No contractor bills found." />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Bill #</Th>
              <Th>Contractor</Th>
              <Th>Site</Th>
              <Th right>Amount</Th>
              <Th>Status</Th>
              <Th>Date</Th>
            </tr>
          </THead>
          <TBody>
            {bills.map((b) => {
              const badge = statusBadge(b.status);
              return (
                <Tr key={b.id} onClick={() => openDetail(b)}>
                  <Td mono muted>{`CB-${String(b.billNumber).padStart(5, '0')}`}</Td>
                  <Td bold>{b.contractor.name}</Td>
                  <Td muted>{b.workDoneRequest.site.name}</Td>
                  <Td right mono>{money(b.totalAmount)}</Td>
                  <Td>
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ background: badge.bg, color: badge.color }}>
                      {badge.label}
                    </span>
                  </Td>
                  <Td muted>{new Date(b.createdAt).toLocaleDateString()}</Td>
                </Tr>
              );
            })}
          </TBody>
        </Table>
      )}

      <Modal open={!!detail} onClose={closeDetail} title={title} maxWidth={480}>
        {!detail ? null : mode === 'view' ? (
          <div className="space-y-4 text-sm" style={{ fontFamily: 'var(--font-body)' }}>
            <div className="grid grid-cols-2 gap-3">
              <div><p style={{ color: 'var(--text-muted)' }}>Contractor</p><p style={{ color: 'var(--navy)' }}>{detail.contractor.name}</p></div>
              <div><p style={{ color: 'var(--text-muted)' }}>Site</p><p style={{ color: 'var(--navy)' }}>{detail.workDoneRequest.site.name}</p></div>
              <div><p style={{ color: 'var(--text-muted)' }}>Amount</p><p style={{ color: 'var(--navy)' }}>{money(detail.totalAmount)}</p></div>
              <div><p style={{ color: 'var(--text-muted)' }}>Status</p><p style={{ color: 'var(--navy)' }}>{detail.status}</p></div>
            </div>
            <div className="flex gap-3 justify-end pt-2" style={{ borderTop: '1px solid var(--border)' }}>
              {detail.status === 'pending' && (
                <>
                  <Button variant="outline" onClick={() => setMode('edit')}>Edit Amount</Button>
                  <Button loading={approving} onClick={handleApprove}>{approving ? 'Approving…' : 'Approve'}</Button>
                </>
              )}
              {detail.status === 'approved' && (
                <Button variant="outline" onClick={() => setMode('void')} style={{ color: 'var(--rust)', borderColor: 'var(--rust)' }}>
                  Void
                </Button>
              )}
            </div>
          </div>
        ) : mode === 'edit' ? (
          <form onSubmit={handleEditSubmit} className="space-y-3">
            <Input label="Total Amount (PKR)" type="number" min="0.01" step="0.01" required value={amountValue} onChange={(e) => setAmountValue(e.target.value)} />
            {error && <p className="text-sm" style={{ color: 'var(--rust)' }}>{error}</p>}
            <div className="flex gap-3 justify-end pt-2">
              <Button type="button" variant="outline" onClick={() => setMode('view')}>Back</Button>
              <Button type="submit" loading={updating}>{updating ? 'Saving…' : 'Save Amount'}</Button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVoidSubmit} className="space-y-3">
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              This reverses the contractor's balance credit from this bill's approval. The bill stays on record, marked voided.
            </p>
            <Textarea label="Reason" required rows={3} value={voidReason} onChange={(e) => setVoidReason(e.target.value)} />
            {error && <p className="text-sm" style={{ color: 'var(--rust)' }}>{error}</p>}
            <div className="flex gap-3 justify-end pt-2">
              <Button type="button" variant="outline" onClick={() => setMode('view')}>Back</Button>
              <Button type="submit" loading={voiding} style={{ background: 'var(--rust)', color: 'white' }}>
                {voiding ? 'Voiding…' : 'Void Bill'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
