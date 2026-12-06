'use client';
import { useState } from 'react';
import {
  useGetSiteAssignmentsQuery, useCreateSiteAssignmentMutation, useRemoveSiteAssignmentMutation, UserSite,
} from '@/lib/api/siteAssignmentsApi';
import { useGetUsersQuery } from '@/lib/api/usersApi';
import { useGetContractorsQuery } from '@/lib/api/contractorsApi';
import { useGetActiveSitesQuery } from '@/lib/api/sitesApi';
import {
  Button, Modal, SearchableSelect,
  Table, THead, TBody, Th, Tr, Td, TableLoading, TableEmpty,
  PageHeader,
} from '@/components/ui';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';

type CandidateRole = 'site_supervisor' | 'contractor';
type RoleFilter = 'all' | CandidateRole;

const roleLabel: Record<string, string> = { site_supervisor: 'Supervisor', contractor: 'Contractor' };

export default function AdminSiteAssignmentsPage() {
  const { data: assignments = [], isLoading } = useGetSiteAssignmentsQuery();
  const { data: supervisorsResult } = useGetUsersQuery({ role: 'site_supervisor', limit: 500 });
  const { data: contractors = [] } = useGetContractorsQuery();
  const { data: sites = [] } = useGetActiveSitesQuery();

  const [createAssignment] = useCreateSiteAssignmentMutation();
  const [removeAssignment, { isLoading: removing }] = useRemoveSiteAssignmentMutation();

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [removeTarget, setRemoveTarget] = useState<UserSite | null>(null);
  const [detailUserId, setDetailUserId] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [candidateRole, setCandidateRole] = useState<CandidateRole>('site_supervisor');
  const [userId, setUserId] = useState('');
  const [siteIds, setSiteIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [assigning, setAssigning] = useState(false);

  const supervisorOptions = (supervisorsResult?.data ?? [])
    .filter((u) => u.isActive && !u.isArchived)
    .map((u) => ({ value: u.id, label: `${u.name} (${u.email})` }));
  const contractorOptions = contractors
    .filter((c) => c.isActive && !c.isArchived)
    .map((c) => ({ value: c.user.id, label: `${c.name} (${c.user.email})` }));
  const userOptions = candidateRole === 'site_supervisor' ? supervisorOptions : contractorOptions;

  const filtered = assignments.filter((a) => roleFilter === 'all' || a.user.role === roleFilter);

  const grouped = Object.values(
    filtered.reduce<Record<string, { userId: string; userName: string; role: string; assignments: UserSite[] }>>((acc, a) => {
      (acc[a.userId] ??= { userId: a.userId, userName: a.user.name, role: a.user.role, assignments: [] }).assignments.push(a);
      return acc;
    }, {}),
  ).sort((a, b) => a.userName.localeCompare(b.userName));

  const detailGroup = grouped.find((g) => g.userId === detailUserId) ?? null;

  function toggleSite(id: string) {
    setSiteIds((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]));
  }

  function resetForm() {
    setCandidateRole('site_supervisor');
    setUserId('');
    setSiteIds([]);
    setError('');
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!userId) { setError('Select a user'); return; }
    if (siteIds.length === 0) { setError('Select at least one site'); return; }

    setAssigning(true);
    const results = await Promise.allSettled(
      siteIds.map((siteId) => createAssignment({ userId, siteId }).unwrap()),
    );
    setAssigning(false);

    const failed = results.filter((r) => r.status === 'rejected').length;
    const succeeded = results.length - failed;
    if (succeeded > 0) toast.success(`Assigned ${succeeded} site${succeeded === 1 ? '' : 's'}.`);
    if (failed > 0) toast.error(`${failed} assignment${failed === 1 ? '' : 's'} failed (likely already assigned).`);

    if (failed === 0) {
      resetForm();
      setShowForm(false);
    }
  }

  async function handleRemoveConfirm() {
    if (!removeTarget) return;
    try {
      await removeAssignment(removeTarget.id).unwrap();
      toast.success('Assignment removed.');
      setRemoveTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.message ?? 'Failed to remove assignment.');
      setRemoveTarget(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Site Assignments"
        subtitle="Assign supervisors and contractors to sites"
        action={
          <div className="flex gap-2">
            <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--border)' }}>
              {(['all', 'site_supervisor', 'contractor'] as RoleFilter[]).map((f) => {
                const active = roleFilter === f;
                return (
                  <button
                    key={f}
                    onClick={() => setRoleFilter(f)}
                    className="px-4 py-2 rounded-lg text-sm font-medium capitalize transition-all cursor-pointer"
                    style={{
                      background: active ? 'white' : 'transparent',
                      color:      active ? 'var(--navy)' : 'var(--text-muted)',
                      boxShadow:  active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    {f === 'all' ? 'All' : roleLabel[f]}
                  </button>
                );
              })}
            </div>
            <Button onClick={() => { resetForm(); setShowForm(true); }}>
              <Plus size={15} /> Assign Sites
            </Button>
          </div>
        }
      />

      {isLoading ? (
        <TableLoading />
      ) : grouped.length === 0 ? (
        <TableEmpty message="No site assignments yet." />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>User</Th>
              <Th>Role</Th>
              <Th>Site</Th>
              <Th>Assigned</Th>
              <Th right />
            </tr>
          </THead>
          <TBody>
            {grouped.map((g) => {
              const single = g.assignments.length === 1 ? g.assignments[0] : null;
              return (
                <Tr key={g.userId}>
                  <Td bold>{g.userName}</Td>
                  <Td muted>{roleLabel[g.role] ?? g.role}</Td>
                  <Td muted>
                    {single ? (
                      single.site.name
                    ) : (
                      <button
                        onClick={() => setDetailUserId(g.userId)}
                        className="underline cursor-pointer"
                        style={{ color: 'var(--navy)', fontFamily: 'var(--font-body)' }}
                      >
                        {g.assignments.length} sites
                      </button>
                    )}
                  </Td>
                  <Td muted>{single ? new Date(single.createdAt).toLocaleDateString() : '—'}</Td>
                  <Td right>
                    {single ? (
                      <Button size="sm" variant="ghost" onClick={() => setRemoveTarget(single)} style={{ color: 'var(--rust)' }}>
                        Remove
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setDetailUserId(g.userId)}>
                        View
                      </Button>
                    )}
                  </Td>
                </Tr>
              );
            })}
          </TBody>
        </Table>
      )}

      {/* Assign Modal */}
      <Modal open={showForm} onClose={() => setShowForm(false)} title="Assign Sites" maxWidth={480}>
        <form onSubmit={handleAssign} className="space-y-3">
          <div>
            <p className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              Assign to
            </p>
            <div className="flex gap-1 p-1 rounded-xl" style={{ background: 'var(--border)' }}>
              {(['site_supervisor', 'contractor'] as CandidateRole[]).map((r) => {
                const active = candidateRole === r;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => { setCandidateRole(r); setUserId(''); }}
                    className="flex-1 px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer"
                    style={{
                      background: active ? 'white' : 'transparent',
                      color:      active ? 'var(--navy)' : 'var(--text-muted)',
                      boxShadow:  active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    {roleLabel[r]}
                  </button>
                );
              })}
            </div>
          </div>

          <SearchableSelect
            label={candidateRole === 'site_supervisor' ? 'Supervisor' : 'Contractor'}
            value={userId}
            onChange={setUserId}
            options={userOptions}
          />

          <div>
            <p className="block text-sm font-medium mb-1.5" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}>
              Sites
            </p>
            <div className="rounded-lg p-2 space-y-1" style={{ border: '1.5px solid var(--border)', maxHeight: 180, overflowY: 'auto' }}>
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
            <Button type="submit" loading={assigning}>{assigning ? 'Assigning…' : 'Assign'}</Button>
          </div>
        </form>
      </Modal>

      {/* Assigned Sites Detail Modal */}
      <Modal
        open={!!detailGroup}
        onClose={() => setDetailUserId(null)}
        title={detailGroup ? `${detailGroup.userName}'s Sites` : 'Assigned Sites'}
        subtitle={detailGroup ? roleLabel[detailGroup.role] ?? detailGroup.role : undefined}
        maxWidth={480}
      >
        {detailGroup && (
          <Table>
            <THead>
              <tr><Th>Site</Th><Th>Assigned</Th><Th right /></tr>
            </THead>
            <TBody>
              {detailGroup.assignments.map((a) => (
                <Tr key={a.id}>
                  <Td bold>{a.site.name}</Td>
                  <Td muted>{new Date(a.createdAt).toLocaleDateString()}</Td>
                  <Td right>
                    <Button size="sm" variant="ghost" onClick={() => setRemoveTarget(a)} style={{ color: 'var(--rust)' }}>
                      Remove
                    </Button>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
      </Modal>

      {/* Remove Confirmation Modal */}
      <Modal open={!!removeTarget} onClose={() => setRemoveTarget(null)} title="Remove Assignment">
        <div className="space-y-4">
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
            Remove <span className="font-semibold" style={{ color: 'var(--navy)' }}>{removeTarget?.user.name}</span>
            {' '}from <span className="font-semibold" style={{ color: 'var(--navy)' }}>{removeTarget?.site.name}</span>?
            They will lose access to that site's data immediately.
          </p>
          <div className="flex gap-3 justify-end pt-1">
            <Button variant="outline" onClick={() => setRemoveTarget(null)}>Cancel</Button>
            <Button loading={removing} onClick={handleRemoveConfirm} style={{ background: 'var(--rust)', color: 'white' }}>
              {removing ? 'Removing…' : 'Remove'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
