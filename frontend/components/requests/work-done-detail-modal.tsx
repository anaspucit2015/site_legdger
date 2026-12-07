'use client';
import { useState } from 'react';
import {
  WorkDoneRequest,
  useApproveWorkDoneRequestMutation,
  useModifyApproveWorkDoneRequestMutation,
  useRejectWorkDoneRequestMutation,
} from '@/lib/api/workDoneRequestsApi';
import { useGetPresignedUrlMutation } from '@/lib/api/uploadsApi';
import { Button, Modal, Input, Textarea } from '@/components/ui';
import { X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

function money(v: string | null) {
  if (v === null) return '—';
  return Number(v).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type Mode = 'view' | 'modify' | 'reject';

interface Props {
  request: WorkDoneRequest | null;
  onClose: () => void;
}

export function WorkDoneDetailModal({ request, onClose }: Props) {
  const [approve, { isLoading: approving }] = useApproveWorkDoneRequestMutation();
  const [modifyApprove, { isLoading: modifying }] = useModifyApproveWorkDoneRequestMutation();
  const [reject, { isLoading: rejecting }] = useRejectWorkDoneRequestMutation();
  const [getPresignedUrl] = useGetPresignedUrlMutation();

  const [mode, setMode] = useState<Mode>('view');
  const [form, setForm] = useState({ approvedQuantity: '', approvedRate: '', approvedAmount: '', inspectionNotes: '' });
  const [inspectionPhotoUrls, setInspectionPhotoUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [error, setError] = useState('');

  function reset() {
    setMode('view');
    setForm({ approvedQuantity: '', approvedRate: '', approvedAmount: '', inspectionNotes: '' });
    setInspectionPhotoUrls([]);
    setRejectionReason('');
    setError('');
  }

  function handleClose() {
    reset();
    onClose();
  }

  function startModify() {
    if (!request) return;
    setForm({
      approvedQuantity: request.approvedQuantity ?? request.quantity,
      approvedRate: request.approvedRate ?? request.rate,
      approvedAmount: request.approvedAmount ?? request.amount,
      inspectionNotes: request.inspectionNotes ?? '',
    });
    setInspectionPhotoUrls(request.inspectionPhotoUrls ?? []);
    setError('');
    setMode('modify');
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

  async function handleModifySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!request) return;
    setError('');
    try {
      await modifyApprove({
        id: request.id,
        approvedQuantity: form.approvedQuantity,
        approvedRate: form.approvedRate,
        approvedAmount: form.approvedAmount,
        inspectionNotes: form.inspectionNotes || undefined,
        inspectionPhotoUrls,
      }).unwrap();
      toast.success('Approved with modifications.');
      handleClose();
    } catch (err: any) {
      setError(err?.data?.message ?? 'Failed to approve.');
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

  async function handlePhotoFile(file: File) {
    setUploading(true);
    try {
      const { presignedUrl, objectUrl } = await getPresignedUrl({ fileName: file.name, fileType: file.type }).unwrap();
      const res = await fetch(presignedUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!res.ok) throw new Error('Upload failed');
      setInspectionPhotoUrls((prev) => [...prev, objectUrl]);
    } catch {
      toast.error('Photo upload failed.');
    } finally {
      setUploading(false);
    }
  }

  const title = mode === 'modify' ? 'Modify & Approve' : mode === 'reject' ? 'Reject Request' : 'Work Done Request';

  return (
    <Modal open={!!request} onClose={handleClose} title={title} maxWidth={600}>
      {!request ? null : mode === 'view' ? (
        <div className="space-y-4 text-sm" style={{ fontFamily: 'var(--font-body)' }}>
          <div className="grid grid-cols-2 gap-3">
            <div><p style={{ color: 'var(--text-muted)' }}>Site</p><p style={{ color: 'var(--navy)' }}>{request.site.name}</p></div>
            <div><p style={{ color: 'var(--text-muted)' }}>Contractor</p><p style={{ color: 'var(--navy)' }}>{request.contractor.name}</p></div>
            <div><p style={{ color: 'var(--text-muted)' }}>Created by</p><p style={{ color: 'var(--navy)' }}>{request.createdBy.name}{request.selfApproved ? ' (self-approved)' : ''}</p></div>
            <div><p style={{ color: 'var(--text-muted)' }}>Status</p><p style={{ color: 'var(--navy)' }}>{request.status}</p></div>
          </div>
          <div><p style={{ color: 'var(--text-muted)' }}>Description</p><p style={{ color: 'var(--navy)' }}>{request.description}</p></div>
          <div className="grid grid-cols-3 gap-3">
            <div><p style={{ color: 'var(--text-muted)' }}>Quantity</p><p style={{ color: 'var(--navy)' }}>{request.quantity} {request.unit}{request.approvedQuantity && request.approvedQuantity !== request.quantity ? ` → ${request.approvedQuantity}` : ''}</p></div>
            <div><p style={{ color: 'var(--text-muted)' }}>Rate</p><p style={{ color: 'var(--navy)' }}>{money(request.rate)}{request.approvedRate && request.approvedRate !== request.rate ? ` → ${money(request.approvedRate)}` : ''}</p></div>
            <div><p style={{ color: 'var(--text-muted)' }}>Amount</p><p style={{ color: 'var(--navy)' }}>{money(request.amount)}{request.approvedAmount && request.approvedAmount !== request.amount ? ` → ${money(request.approvedAmount)}` : ''}</p></div>
          </div>
          {request.inspectionNotes && (
            <div><p style={{ color: 'var(--text-muted)' }}>Inspection notes</p><p style={{ color: 'var(--navy)' }}>{request.inspectionNotes}</p></div>
          )}
          {request.rejectionReason && (
            <div><p style={{ color: 'var(--text-muted)' }}>Rejection reason</p><p style={{ color: 'var(--rust)' }}>{request.rejectionReason}</p></div>
          )}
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
          {request.inspectionPhotoUrls.length > 0 && (
            <div>
              <p className="mb-1.5" style={{ color: 'var(--text-muted)' }}>Inspection photos</p>
              <div className="grid grid-cols-4 gap-2">
                {request.inspectionPhotoUrls.map((url) => (
                  <a key={url} href={url} target="_blank" rel="noreferrer">
                    <img src={url} alt="" className="w-full aspect-square object-cover rounded-lg" style={{ border: '1px solid var(--border)' }} />
                  </a>
                ))}
              </div>
            </div>
          )}
          {request.changes.length > 0 && (
            <div>
              <p className="mb-1.5" style={{ color: 'var(--text-muted)' }}>Changes on review</p>
              <ul className="space-y-1">
                {request.changes.map((c) => (
                  <li key={c.id} style={{ color: 'var(--navy)' }}>
                    <span className="capitalize">{c.field}</span>: {c.oldValue ?? '—'} → {c.newValue ?? '—'}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {request.status === 'pending' && (
            <div className="flex gap-3 justify-end pt-2" style={{ borderTop: '1px solid var(--border)' }}>
              <Button variant="outline" onClick={() => setMode('reject')} style={{ color: 'var(--rust)', borderColor: 'var(--rust)' }}>
                Reject
              </Button>
              <Button variant="outline" onClick={startModify}>
                Modify &amp; Approve
              </Button>
              <Button loading={approving} onClick={handleApprove}>
                {approving ? 'Approving…' : 'Approve'}
              </Button>
            </div>
          )}
        </div>
      ) : mode === 'modify' ? (
        <form onSubmit={handleModifySubmit} className="space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <Input label="Approved Quantity" value={form.approvedQuantity} onChange={(e) => setForm({ ...form, approvedQuantity: e.target.value })} />
            <Input label="Approved Rate" value={form.approvedRate} onChange={(e) => setForm({ ...form, approvedRate: e.target.value })} />
            <Input label="Approved Amount" value={form.approvedAmount} onChange={(e) => setForm({ ...form, approvedAmount: e.target.value })} />
          </div>
          <Textarea label="Inspection Notes" rows={3} value={form.inspectionNotes} onChange={(e) => setForm({ ...form, inspectionNotes: e.target.value })} />

          <div>
            <p className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              Inspection Photos
            </p>
            <div className="flex flex-wrap gap-2">
              {inspectionPhotoUrls.map((url) => (
                <div key={url} className="relative">
                  <img src={url} alt="" className="rounded-lg object-cover" style={{ width: 72, height: 72, border: '1px solid var(--border)' }} />
                  <button
                    type="button"
                    onClick={() => setInspectionPhotoUrls((prev) => prev.filter((u) => u !== url))}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full flex items-center justify-center"
                    style={{ background: 'var(--rust)', color: 'white' }}
                  >
                    <X size={10} strokeWidth={2.5} />
                  </button>
                </div>
              ))}
              <label
                className="flex items-center justify-center rounded-lg cursor-pointer"
                style={{ width: 72, height: 72, border: '1.5px dashed var(--border)' }}
              >
                {uploading ? <Loader2 size={16} className="animate-spin" style={{ color: 'var(--navy)' }} /> : <span className="text-xs" style={{ color: 'var(--text-muted)' }}>+ Add</span>}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handlePhotoFile(f); e.target.value = ''; }}
                />
              </label>
            </div>
          </div>

          {error && <p className="text-sm" style={{ color: 'var(--rust)' }}>{error}</p>}
          <div className="flex gap-3 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => setMode('view')}>Back</Button>
            <Button type="submit" loading={modifying}>{modifying ? 'Approving…' : 'Approve with Changes'}</Button>
          </div>
        </form>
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
