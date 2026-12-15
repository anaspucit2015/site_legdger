'use client';
import { useState } from 'react';
import { useGetWorkDoneRequestsQuery, WorkDoneRequest } from '@/lib/api/workDoneRequestsApi';
import { useGetMySiteAssignmentsQuery } from '@/lib/api/siteAssignmentsApi';
import { WorkDoneDetailModal } from '@/components/requests/work-done-detail-modal';
import {
  NativeSelect,
  Table, THead, TBody, Th, Tr, Td, TableLoading, TableEmpty,
  PageHeader,
} from '@/components/ui';

type StatusFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled';

function statusBadge(status: string) {
  switch (status) {
    case 'approved':  return { label: 'Approved',  bg: '#edf7f2', color: '#1e6e49' };
    case 'rejected':  return { label: 'Rejected',  bg: '#fdf0ed', color: 'var(--rust)' };
    case 'cancelled': return { label: 'Cancelled', bg: '#f2f2f2', color: '#888' };
    default:          return { label: 'Pending',   bg: '#fff8ec', color: '#b87a10' };
  }
}

function money(v: string | null) {
  if (v === null) return '—';
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function SupervisorWorkDoneRequestsPage() {
  const [siteId, setSiteId] = useState('');
  const [status, setStatus] = useState<StatusFilter>('pending');
  const { data: mySites = [] } = useGetMySiteAssignmentsQuery();
  const { data: requests = [], isLoading } = useGetWorkDoneRequestsQuery({
    ...(siteId ? { siteId } : {}),
    ...(status !== 'all' ? { status } : {}),
  });

  const [detail, setDetail] = useState<WorkDoneRequest | null>(null);

  return (
    <div>
      <PageHeader
        title="Work Done Requests"
        subtitle="Approve, modify, or reject pending requests"
        action={
          <div className="flex gap-2 items-center">
            <NativeSelect
              value={siteId}
              onChange={setSiteId}
              options={mySites.map((a) => ({ value: a.site.id, label: a.site.name }))}
              placeholder="All my sites"
            />
            <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--border)' }}>
              {(['all', 'pending', 'approved', 'rejected', 'cancelled'] as StatusFilter[]).map((f) => {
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
      ) : requests.length === 0 ? (
        <TableEmpty message="No work done requests found." />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Site</Th>
              <Th>Contractor</Th>
              <Th>Description</Th>
              <Th right>Amount</Th>
              <Th>Status</Th>
              <Th>Submitted</Th>
            </tr>
          </THead>
          <TBody>
            {requests.map((r) => {
              const badge = statusBadge(r.status);
              return (
                <Tr key={r.id} onClick={() => setDetail(r)}>
                  <Td muted>{r.site.name}</Td>
                  <Td bold>{r.contractor.name}</Td>
                  <Td muted>{r.description}</Td>
                  <Td right mono>{money(r.approvedAmount ?? r.amount)}</Td>
                  <Td>
                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ background: badge.bg, color: badge.color }}>
                      {badge.label}
                    </span>
                  </Td>
                  <Td muted>{new Date(r.createdAt).toLocaleDateString()}</Td>
                </Tr>
              );
            })}
          </TBody>
        </Table>
      )}

      <WorkDoneDetailModal request={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
