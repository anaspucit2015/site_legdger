'use client';
import { useState } from 'react';
import {
  GoodsReceipt,
  useApproveGoodsReceiptMutation,
  useRejectGoodsReceiptMutation,
} from '@/lib/api/goodsReceiptsApi';
import {
  Button, Modal, Textarea,
  Table, THead, TBody, Th, Tr, Td,
} from '@/components/ui';
import { toast } from 'sonner';

type Mode = 'view' | 'reject';

interface Props {
  request: GoodsReceipt | null;
  onClose: () => void;
}

export function GrnDetailModal({ request, onClose }: Props) {
  const [approve, { isLoading: approving }] = useApproveGoodsReceiptMutation();
  const [reject, { isLoading: rejecting }] = useRejectGoodsReceiptMutation();

  const [mode, setMode] = useState<Mode>('view');
  const [rejectionReason, setRejectionReason] = useState('');
  const [error, setError] = useState('');

  function handleClose() {
    setMode('view');
    setRejectionReason('');
    setError('');
    onClose();
  }

  async function handleApprove() {
    if (!request) return;
    try {
      await approve(request.id).unwrap();
      toast.success('Request approved.');
      handleClose();
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to approve.');
    }
  }

  async function handleRejectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!request) return;
    if (!rejectionReason.trim()) {
      setError('Rejection reason is required');
      return;
    }
    setError('');
    try {
      await reject({ id: request.id, rejectionReason }).unwrap();
      toast.success('Request rejected.');
      handleClose();
    } catch (err: any) {
      setError(err?.data?.message ?? 'Failed to reject.');
    }
  }

  return (
    <Modal open={!!request} onClose={handleClose} title={mode === 'reject' ? 'Reject Request' : 'Goods Receipt'} maxWidth={560}>
      {!request ? null : mode === 'view' ? (
        <div className="space-y-4 text-sm" style={{ fontFamily: 'var(--font-body)' }}>
          <div className="grid grid-cols-2 gap-3">
            <div><p style={{ color: 'var(--text-muted)' }}>Site</p><p style={{ color: 'var(--navy)' }}>{request.site.name}</p></div>
            <div><p style={{ color: 'var(--text-muted)' }}>Created by</p><p style={{ color: 'var(--navy)' }}>{request.createdBy.name}</p></div>
            <div><p style={{ color: 'var(--text-muted)' }}>Linked demand</p><p style={{ color: 'var(--navy)' }}>{request.demandRequest ? request.demandRequest.status : '—'}</p></div>
            <div><p style={{ color: 'var(--text-muted)' }}>Status</p><p style={{ color: 'var(--navy)' }}>{request.status}</p></div>
          </div>
          {request.notes && (
            <div><p style={{ color: 'var(--text-muted)' }}>Notes</p><p style={{ color: 'var(--navy)' }}>{request.notes}</p></div>
          )}
          {request.rejectionReason && (
            <div><p style={{ color: 'var(--text-muted)' }}>Rejection reason</p><p style={{ color: 'var(--rust)' }}>{request.rejectionReason}</p></div>
          )}
          <div>
            <p className="mb-1.5" style={{ color: 'var(--text-muted)' }}>Line items</p>
            <Table>
              <THead>
                <tr><Th>Item</Th><Th right>Quantity</Th><Th>Unit</Th></tr>
              </THead>
              <TBody>
                {request.lineItems.map((li) => (
                  <Tr key={li.id}>
                    <Td>{li.item}</Td>
                    <Td right mono>{li.quantity}</Td>
                    <Td muted>{li.unit}</Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </div>
          {request.photoUrls.length > 0 && (
            <div>
              <p className="mb-1.5" style={{ color: 'var(--text-muted)' }}>Photos</p>
              <div className="grid grid-cols-4 gap-2">
                {request.photoUrls.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt="" className="w-full aspect-square object-cover rounded-lg" style={{ border: '1px solid var(--border)' }} />
                  </a>
                ))}
              </div>
            </div>
          )}

          {request.status === 'pending' && (
            <div className="flex gap-3 justify-end pt-2" style={{ borderTop: '1px solid var(--border)' }}>
              <Button variant="outline" onClick={() => setMode('reject')} style={{ color: 'var(--rust)', borderColor: 'var(--rust)' }}>
                Reject
              </Button>
              <Button loading={approving} onClick={handleApprove}>
                {approving ? 'Approving…' : 'Approve'}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleRejectSubmit} className="space-y-3">
          <Textarea
            label="Rejection Reason"
            required
            rows={4}
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
          />
          {error && <p className="text-sm" style={{ color: 'var(--rust)' }}>{error}</p>}
          <div className="flex gap-3 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => setMode('view')}>Back</Button>
            <Button type="submit" loading={rejecting} style={{ background: 'var(--rust)', color: 'white' }}>
              {rejecting ? 'Rejecting…' : 'Reject Request'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
