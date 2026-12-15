import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusChip } from '@/components/status-chip';
import { Button } from '@/components/button';
import { RejectReasonModal } from '@/components/reject-reason-modal';
import { PhotoGallery } from '@/components/photo-gallery';
import { ModifyApproveForm } from '@/components/forms/modify-approve-form';
import { Brand } from '@/constants/theme';
import {
  useGetWorkDoneRequestQuery,
  useApproveWorkDoneRequestMutation,
  useModifyAndApproveWorkDoneRequestMutation,
  useRejectWorkDoneRequestMutation,
} from '@/api/workDoneRequestsApi';
import {
  useGetDemandRequestQuery,
  useApproveDemandRequestMutation,
  useRejectDemandRequestMutation,
} from '@/api/demandRequestsApi';
import {
  useGetGoodsReceiptQuery,
  useApproveGoodsReceiptMutation,
  useRejectGoodsReceiptMutation,
} from '@/api/goodsReceiptsApi';

export default function ReviewDetailScreen() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();

  if (type === 'work-done') return <WorkDoneReview id={id} />;
  if (type === 'demand') return <DemandReview id={id} />;
  if (type === 'grn') return <GrnReview id={id} />;
  return (
    <View style={styles.center}>
      <Text>Unknown request type.</Text>
    </View>
  );
}

// ─── Work Done ─────────────────────────────────────────────────────────────

function WorkDoneReview({ id }: { id: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<'view' | 'modify'>('view');
  const [rejecting, setRejecting] = useState(false);
  const { data, isLoading } = useGetWorkDoneRequestQuery(id);
  const [approve, { isLoading: approving }] = useApproveWorkDoneRequestMutation();
  const [modifyAndApprove, { isLoading: modifying }] = useModifyAndApproveWorkDoneRequestMutation();
  const [reject, { isLoading: isRejecting }] = useRejectWorkDoneRequestMutation();

  if (isLoading || !data) return <Loading />;

  if (mode === 'modify') {
    return (
      <ScrollView keyboardShouldPersistTaps="handled">
        <ModifyApproveForm
          original={{ quantity: data.quantity, unit: data.unit, rate: data.rate, amount: data.amount }}
          submitting={modifying}
          onCancel={() => setMode('view')}
          onSubmit={async (body) => {
            try {
              await modifyAndApprove({ id, body }).unwrap();
              router.back();
            } catch {
              Alert.alert('Could not approve', 'Please check your connection and try again.');
            }
          }}
        />
      </ScrollView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <StatusChip status={data.status} />
      <Field label="Site" value={data.site.name} />
      <Field label="Contractor" value={data.contractor.name} />
      <Field label="Submitted by" value={`${data.createdBy.name} (${data.createdBy.role})`} />
      <Field label="Description" value={data.description} />
      <Field label="Quantity" value={`${data.quantity} ${data.unit}`} />
      <Field label="Rate" value={data.rate} />
      <Field label="Amount" value={data.amount} />
      <PhotoGallery label="Photos" urls={data.photoUrls} />

      {data.status === 'rejected' && data.rejectionReason && <Field label="Rejection reason" value={data.rejectionReason} danger />}
      {data.status === 'approved' && (
        <>
          {data.inspectionNotes && <Field label="Inspection notes" value={data.inspectionNotes} />}
          <PhotoGallery label="Inspection photos" urls={data.inspectionPhotoUrls} />
          {data.selfApproved && <Field label="Note" value="This request was created and approved by the same supervisor (on-behalf-of a contractor)." />}
        </>
      )}

      {data.status === 'pending' && (
        <View style={styles.actions}>
          <Button
            title="Approve"
            loading={approving}
            onPress={() => confirmApprove(() => approve(id).unwrap(), () => router.back())}
          />
          <Button title="Modify & Approve" variant="secondary" onPress={() => setMode('modify')} />
          <Button title="Reject" variant="danger" onPress={() => setRejecting(true)} />
        </View>
      )}

      <RejectReasonModal
        visible={rejecting}
        submitting={isRejecting}
        onCancel={() => setRejecting(false)}
        onConfirm={async (rejectionReason) => {
          try {
            await reject({ id, rejectionReason }).unwrap();
            setRejecting(false);
            router.back();
          } catch {
            Alert.alert('Could not reject', 'Please check your connection and try again.');
          }
        }}
      />
    </ScrollView>
  );
}

// ─── Demand Request ────────────────────────────────────────────────────────

function DemandReview({ id }: { id: string }) {
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const { data, isLoading } = useGetDemandRequestQuery(id);
  const [approve, { isLoading: approving }] = useApproveDemandRequestMutation();
  const [reject, { isLoading: isRejecting }] = useRejectDemandRequestMutation();

  if (isLoading || !data) return <Loading />;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <StatusChip status={data.status} />
      <Field label="Site" value={data.site.name} />
      <Field label="Submitted by" value={`${data.createdBy.name} (${data.createdBy.role})`} />
      {data.vendor && <Field label="Vendor" value={data.vendor.name} />}
      <LineItems items={data.lineItems} />
      {data.notes && <Field label="Notes" value={data.notes} />}
      {data.status === 'rejected' && data.rejectionReason && <Field label="Rejection reason" value={data.rejectionReason} danger />}

      {data.status === 'pending' && (
        <View style={styles.actions}>
          <Button
            title="Approve"
            loading={approving}
            onPress={() => confirmApprove(() => approve(id).unwrap(), () => router.back())}
          />
          <Button title="Reject" variant="danger" onPress={() => setRejecting(true)} />
        </View>
      )}

      <RejectReasonModal
        visible={rejecting}
        submitting={isRejecting}
        onCancel={() => setRejecting(false)}
        onConfirm={async (rejectionReason) => {
          try {
            await reject({ id, rejectionReason }).unwrap();
            setRejecting(false);
            router.back();
          } catch {
            Alert.alert('Could not reject', 'Please check your connection and try again.');
          }
        }}
      />
    </ScrollView>
  );
}

// ─── GRN ────────────────────────────────────────────────────────────────────

function GrnReview({ id }: { id: string }) {
  const router = useRouter();
  const [rejecting, setRejecting] = useState(false);
  const { data, isLoading } = useGetGoodsReceiptQuery(id);
  const [approve, { isLoading: approving }] = useApproveGoodsReceiptMutation();
  const [reject, { isLoading: isRejecting }] = useRejectGoodsReceiptMutation();

  if (isLoading || !data) return <Loading />;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <StatusChip status={data.status} />
      <Field label="Site" value={data.site.name} />
      <Field label="Submitted by" value={`${data.createdBy.name} (${data.createdBy.role})`} />
      {data.demandRequest && <Field label="Linked Demand" value={`#${data.demandRequest.id.slice(-6)} (${data.demandRequest.status})`} />}
      <LineItems items={data.lineItems} />
      <PhotoGallery label="Photos" urls={data.photoUrls} />
      {data.notes && <Field label="Notes" value={data.notes} />}
      {data.status === 'rejected' && data.rejectionReason && <Field label="Rejection reason" value={data.rejectionReason} danger />}

      {data.status === 'pending' && (
        <View style={styles.actions}>
          <Button
            title="Approve"
            loading={approving}
            onPress={() => confirmApprove(() => approve(id).unwrap(), () => router.back())}
          />
          <Button title="Reject" variant="danger" onPress={() => setRejecting(true)} />
        </View>
      )}

      <RejectReasonModal
        visible={rejecting}
        submitting={isRejecting}
        onCancel={() => setRejecting(false)}
        onConfirm={async (rejectionReason) => {
          try {
            await reject({ id, rejectionReason }).unwrap();
            setRejecting(false);
            router.back();
          } catch {
            Alert.alert('Could not reject', 'Please check your connection and try again.');
          }
        }}
      />
    </ScrollView>
  );
}

// ─── Shared bits ────────────────────────────────────────────────────────────

function confirmApprove(action: () => Promise<unknown>, onDone: () => void) {
  Alert.alert('Approve this request?', 'The bill/vendor flow downstream will treat this as approved.', [
    { text: 'Cancel', style: 'cancel' },
    {
      text: 'Approve',
      onPress: async () => {
        try {
          await action();
          onDone();
        } catch {
          Alert.alert('Could not approve', 'Please check your connection and try again.');
        }
      },
    },
  ]);
}

function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator />
    </View>
  );
}

function Field({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={[styles.fieldValue, danger && styles.dangerText]}>{value}</Text>
    </View>
  );
}

function LineItems({ items }: { items: { item: string; quantity: string; unit: string }[] }) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>Item Lines</Text>
      {items.map((li, i) => (
        <Text key={i} style={styles.fieldValue}>
          • {li.item} — {li.quantity} {li.unit}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 4 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: Brand.textMuted },
  fieldValue: { fontSize: 16, color: Brand.textPrimary },
  dangerText: { color: Brand.rust },
  actions: { gap: 12, marginTop: 12 },
});
