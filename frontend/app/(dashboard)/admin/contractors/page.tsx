'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  useGetContractorsQuery, useCreateContractorMutation, useUpdateContractorMutation, Contractor,
} from '@/lib/api/contractorsApi';
import { useGetActiveSitesQuery } from '@/lib/api/sitesApi';
import {
  Button, Input, Modal,
  Table, THead, TBody, Th, Tr, Td, TableLoading,
  PageHeader,
} from '@/components/ui';
import { Plus, Wallet } from 'lucide-react';
import { toast } from 'sonner';

type Filter = 'all' | 'active' | 'inactive' | 'archived';

function statusBadge(c: Contractor) {
  if (c.isArchived) return { label: 'Archived', bg: '#fef3e2', color: '#92400e' };
  if (c.isActive)   return { label: 'Active',   bg: '#edf7f2', color: '#1e6e49' };
  return               { label: 'Inactive',  bg: '#f2f2f2', color: '#888'    };
}

const emptyForm = {
  name: '', email: '', password: '',
  contactPerson: '', phone: '', contactEmail: '', address: '',
  bankName: '', accountTitle: '', accountNumber: '', iban: '', branchCode: '',
  currentBalance: '',
};

export default function AdminContractorsPage() {
  const { data: contractors = [], isLoading } = useGetContractorsQuery();
  const { data: sites = [] } = useGetActiveSitesQuery();

  const [createContractor, { isLoading: creating }] = useCreateContractorMutation();
  const [updateContractor] = useUpdateContractorMutation();

  const [filter, setFilter] = useState<Filter>('all');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  const filtered = contractors.filter((c) => {
    if (filter === 'archived') return c.isArchived;
    if (filter === 'active')   return c.isActive && !c.isArchived;
    if (filter === 'inactive') return !c.isActive && !c.isArchived;
    return !c.isArchived; // 'all' hides archived
  });

  function toggleSite(id: string) {
    setSiteIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  }

  function resetForm() {
    setForm(emptyForm);
    setSiteIds([]);
    setError('');
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (siteIds.length === 0) {
      setError('Select at least one site');
      return;
    }
    try {
      await createContractor({
        name: form.name,
        email: form.email,
        password: form.password,
        siteIds,
        ...(form.contactPerson ? { contactPerson: form.contactPerson } : {}),
        ...(form.phone ? { phone: form.phone } : {}),
        ...(form.contactEmail ? { contactEmail: form.contactEmail } : {}),
        ...(form.address ? { address: form.address } : {}),
        ...(form.bankName ? { bankName: form.bankName } : {}),
        ...(form.accountTitle ? { accountTitle: form.accountTitle } : {}),
        ...(form.accountNumber ? { accountNumber: form.accountNumber } : {}),
        ...(form.iban ? { iban: form.iban } : {}),
        ...(form.branchCode ? { branchCode: form.branchCode } : {}),
        ...(form.currentBalance ? { currentBalance: Number(form.currentBalance) } : {}),
      }).unwrap();
      resetForm();
      setShowForm(false);
      toast.success('Contractor created successfully.');
    } catch (err: any) {
      setError(err?.data?.message ?? 'Failed to create contractor');
    }
  }

  async function handleDeactivate(id: string) {
    try {
      await updateContractor({ id, isActive: false }).unwrap();
      toast.success('Contractor deactivated successfully.');
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to deactivate contractor.');
    }
  }

  async function handleReactivate(id: string) {
    try {
      await updateContractor({ id, isActive: true }).unwrap();
      toast.success('Contractor reactivated successfully.');
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to reactivate contractor.');
    }
  }

  async function handleArchive(id: string) {
    try {
      await updateContractor({ id, isArchived: true }).unwrap();
      toast.success('Contractor archived successfully.');
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to archive contractor.');
    }
  }

  return (
    <div>
      <PageHeader
        title="Contractors"
        subtitle="Create contractor logins and manage their status"
        action={
          <div className="flex gap-2">
            <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--border)' }}>
              {(['all', 'active', 'inactive', 'archived'] as Filter[]).map((f) => {
                const active = filter === f;
                return (
                  <button
                    key={f}
                    onClick={() => setFilter(f)}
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
            <Button onClick={() => { resetForm(); setShowForm(true); }}>
              <Plus size={15} /> Add Contractor
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <TableLoading />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Name</Th>
              <Th>Login Email</Th>
              <Th>Contact</Th>
              <Th>Status</Th>
              <Th right />
            </tr>
          </THead>
          <TBody>
            {filtered.map((c) => {
              const badge = statusBadge(c);
              return (
                <Tr key={c.id}>
                  <Td bold>{c.name}</Td>
                  <Td muted>{c.user.email}</Td>
                  <Td muted>{c.contactPerson ?? c.phone ?? '—'}</Td>
                  <Td>
                    <span
                      className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold"
                      style={{ background: badge.bg, color: badge.color }}
                    >
                      {badge.label}
                    </span>
                  </Td>
                  <Td right>
                    <div className="flex gap-2 justify-end">
                      <Link href={`/admin/contractor-payments?contractorId=${c.id}`}>
                        <Button size="sm" variant="ghost">
                          <Wallet size={13} /> Payments
                        </Button>
                      </Link>
                      {!c.isActive && !c.isArchived && (
                        <Button size="sm" variant="ghost" onClick={() => handleReactivate(c.id)} style={{ color: '#1e6e49' }}>
                          Reactivate
                        </Button>
                      )}
                      {c.isActive && !c.isArchived && (
                        <Button size="sm" variant="ghost" onClick={() => handleDeactivate(c.id)} style={{ color: 'var(--text-muted)' }}>
                          Deactivate
                        </Button>
                      )}
                      {!c.isArchived && (
                        <Button size="sm" variant="ghost" onClick={() => handleArchive(c.id)} style={{ color: 'var(--rust)' }}>
                          Archive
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

      {/* Add Contractor Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="Add Contractor" maxWidth={720}>
        <form onSubmit={handleCreate} className="space-y-3">
          <Input label="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Login Email" required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Input label="Password" required type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Contact Person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} />
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Contact Email" type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} />
            <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Bank Name" value={form.bankName} onChange={(e) => setForm({ ...form, bankName: e.target.value })} />
            <Input label="Account Title" value={form.accountTitle} onChange={(e) => setForm({ ...form, accountTitle: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Account Number" value={form.accountNumber} onChange={(e) => setForm({ ...form, accountNumber: e.target.value })} />
            <Input label="IBAN" value={form.iban} onChange={(e) => setForm({ ...form, iban: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Branch Code" value={form.branchCode} onChange={(e) => setForm({ ...form, branchCode: e.target.value })} />
            <Input
              label="Opening Balance (PKR) — optional"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={form.currentBalance}
              onChange={(e) => setForm({ ...form, currentBalance: e.target.value })}
            />
          </div>

          <div>
            <p className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              Sites
            </p>
            <div className="rounded-lg p-2 space-y-1" style={{ border: '1.5px solid var(--border)', maxHeight: 160, overflowY: 'auto' }}>
              {sites.map((s) => (
                <label key={s.id} className="flex items-center gap-2 px-2 py-1.5 rounded-md text-sm cursor-pointer" style={{ fontFamily: 'var(--font-body)' }}>
                  <input type="checkbox" checked={siteIds.includes(s.id)} onChange={() => toggleSite(s.id)} />
                  {s.name}
                </label>
              ))}
            </div>
          </div>

          {error && <p className="text-sm" style={{ color: 'var(--rust)' }}>{error}</p>}
          <div className="flex gap-3 justify-end pt-2">
            <Button type="button" variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button type="submit" loading={creating}>{creating ? 'Creating…' : 'Create Contractor'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
