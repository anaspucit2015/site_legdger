import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusChip } from '@/components/status-chip';
import { Button } from '@/components/button';
import { Brand } from '@/constants/theme';
import { PhotoGallery } from '@/components/photo-gallery';
import { WorkDoneRequestForm, type WorkDoneFormValues } from '@/components/forms/work-done-request-form';
import { DemandRequestForm, type DemandFormValues } from '@/components/forms/demand-request-form';
import { GrnForm, type GrnFormValues } from '@/components/forms/grn-form';
import {
  useGetWorkDoneRequestQuery,
  useUpdateWorkDoneRequestMutation,
  useCancelWorkDoneRequestMutation,
  useResubmitWorkDoneRequestMutation,
} from '@/api/workDoneRequestsApi';
import {
  useGetDemandRequestQuery,
  useUpdateDemandRequestMutation,
  useCancelDemandRequestMutation,
  useResubmitDemandRequestMutation,
} from '@/api/demandRequestsApi';
import {
  useGetGoodsReceiptQuery,
  useUpdateGoodsReceiptMutation,
  useCancelGoodsReceiptMutation,
  useResubmitGoodsReceiptMutation,
} from '@/api/goodsReceiptsApi';

type Mode = 'view' | 'edit' | 'resubmit';

export default function RequestDetailScreen() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();

  if (type === 'work-done') return <WorkDoneDetail id={id} />;
  if (type === 'demand') return <DemandDetail id={id} />;
  if (type === 'grn') return <GrnDetail id={id} />;
  return (
    <View style={styles.center}>
      <Text>Unknown request type.</Text>
    </View>
  );
}

// ─── Work Done ─────────────────────────────────────────────────────────────

function WorkDoneDetail({ id }: { id: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('view');
  const { data, isLoading } = useGetWorkDoneRequestQuery(id);
  const [update, { isLoading: saving }] = useUpdateWorkDoneRequestMutation();
  const [cancel, { isLoading: cancelling }] = useCancelWorkDoneRequestMutation();
  const [resubmit, { isLoading: resubmitting }] = useResubmitWorkDoneRequestMutation();

  if (isLoading || !data) return <Loading />;

  if (mode === 'edit' || mode === 'resubmit') {
    return (
      <ScrollView keyboardShouldPersistTaps="handled">
        <WorkDoneRequestForm
          mode={mode}
          initial={{
            siteId: data.siteId,
            siteName: data.site.name,
            description: data.description,
            quantity: data.quantity,
            unit: data.unit,
            rate: data.rate,
            amount: data.amount,
            photoUrls: data.photoUrls,
          }}
          submitting={mode === 'edit' ? saving : resubmitting}
          submitLabel={mode === 'edit' ? 'Save changes' : 'Resubmit'}
          onSubmit={async (values: WorkDoneFormValues) => {
            try {
              const body = {
                description: values.description,
                quantity: values.quantity,
                unit: values.unit,
                rate: values.rate,
                amount: values.amount,
                photoUrls: values.photoUrls,
              };
              if (mode === 'edit') await update({ id, body }).unwrap();
              else await resubmit({ id, body }).unwrap();
              setMode('view');
            } catch {
              Alert.alert('Could not save', 'Please check your connection and try again.');
            }
          }}
        />
        <View style={styles.cancelEditWrap}>
          <Button title="Cancel editing" variant="secondary" onPress={() => setMode('view')} />
        </View>
      </ScrollView>
    );
  }

  const changedFields = new Set(data.changes.map((c) => c.field));

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <StatusChip status={data.status} />
      <Field label="Site" value={data.site.name} />
      <Field label="Description" value={data.description} />
      <DiffField label="Quantity" original={data.quantity} approved={data.approvedQuantity} unit={data.unit} changed={changedFields.has('quantity')} />
      <DiffField label="Rate" original={data.rate} approved={data.approvedRate} changed={changedFields.has('rate')} />
      <DiffField label="Amount" original={data.amount} approved={data.approvedAmount} changed={changedFields.has('amount')} />
      <PhotoGallery label="Your photos" urls={data.photoUrls} />

      {data.status === 'rejected' && data.rejectionReason && <Field label="Rejection reason" value={data.rejectionReason} danger />}

      {data.status === 'approved' && (
        <>
          {data.inspectionNotes && <Field label="Inspection notes" value={data.inspectionNotes} />}
          <PhotoGallery label="Inspection photos" urls={data.inspectionPhotoUrls} />
          {data.selfApproved && <Field label="Note" value="This request was created and approved by the same supervisor (on-behalf-of a contractor)." />}
        </>
      )}

      <View style={styles.actions}>
        {data.status === 'pending' && (
          <>
            <Button title="Edit" onPress={() => setMode('edit')} />
            <Button
              title="Cancel request"
              variant="danger"
              loading={cancelling}
              onPress={() => confirmCancel(() => cancel(id).unwrap(), () => router.back())}
            />
          </>
        )}
        {data.status === 'rejected' && <Button title="Resubmit" onPress={() => setMode('resubmit')} />}
      </View>
    </ScrollView>
  );
}

// ─── Demand Request ────────────────────────────────────────────────────────

function DemandDetail({ id }: { id: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('view');
  const { data, isLoading } = useGetDemandRequestQuery(id);
  const [update, { isLoading: saving }] = useUpdateDemandRequestMutation();
  const [cancel, { isLoading: cancelling }] = useCancelDemandRequestMutation();
  const [resubmit, { isLoading: resubmitting }] = useResubmitDemandRequestMutation();

  if (isLoading || !data) return <Loading />;

  if (mode === 'edit' || mode === 'resubmit') {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 220 }}>
          <DemandRequestForm
            mode={mode}
            initial={{
              siteId: data.siteId,
              siteName: data.site.name,
              vendorId: data.vendorId ?? undefined,
              lineItems: data.lineItems.map((li) => ({ item: li.item, quantity: li.quantity, unit: li.unit })),
              notes: data.notes ?? undefined,
            }}
            submitting={mode === 'edit' ? saving : resubmitting}
            submitLabel={mode === 'edit' ? 'Save changes' : 'Resubmit'}
            onSubmit={async (values: DemandFormValues) => {
              try {
                const body = { vendorId: values.vendorId, lineItems: values.lineItems, notes: values.notes };
                if (mode === 'edit') await update({ id, body }).unwrap();
                else await resubmit({ id, body }).unwrap();
                setMode('view');
              } catch {
                Alert.alert('Could not save', 'Please check your connection and try again.');
              }
            }}
          />
          <View style={styles.cancelEditWrap}>
            <Button title="Cancel editing" variant="secondary" onPress={() => setMode('view')} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <StatusChip status={data.status} />
      <Field label="Site" value={data.site.name} />
      {data.vendor && <Field label="Vendor" value={data.vendor.name} />}
      <LineItems items={data.lineItems} />
      {data.notes && <Field label="Notes" value={data.notes} />}
      {data.status === 'rejected' && data.rejectionReason && <Field label="Rejection reason" value={data.rejectionReason} danger />}

      <View style={styles.actions}>
        {data.status === 'pending' && (
          <>
            <Button title="Edit" onPress={() => setMode('edit')} />
            <Button
              title="Cancel request"
              variant="danger"
              loading={cancelling}
              onPress={() => confirmCancel(() => cancel(id).unwrap(), () => router.back())}
            />
          </>
        )}
        {data.status === 'rejected' && <Button title="Resubmit" onPress={() => setMode('resubmit')} />}
      </View>
    </ScrollView>
  );
}

// ─── GRN ────────────────────────────────────────────────────────────────────

function GrnDetail({ id }: { id: string }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('view');
  const { data, isLoading } = useGetGoodsReceiptQuery(id);
  const [update, { isLoading: saving }] = useUpdateGoodsReceiptMutation();
  const [cancel, { isLoading: cancelling }] = useCancelGoodsReceiptMutation();
  const [resubmit, { isLoading: resubmitting }] = useResubmitGoodsReceiptMutation();

  if (isLoading || !data) return <Loading />;

  if (mode === 'edit' || mode === 'resubmit') {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 220 }}>
          <GrnForm
            mode={mode}
            initial={{
              siteId: data.siteId,
              siteName: data.site.name,
              demandRequestId: data.demandRequestId ?? undefined,
              lineItems: data.lineItems.map((li) => ({ item: li.item, quantity: li.quantity, unit: li.unit })),
              photoUrls: data.photoUrls,
              notes: data.notes ?? undefined,
            }}
            submitting={mode === 'edit' ? saving : resubmitting}
            submitLabel={mode === 'edit' ? 'Save changes' : 'Resubmit'}
            onSubmit={async (values: GrnFormValues) => {
              try {
                const body = {
                  demandRequestId: values.demandRequestId,
                  lineItems: values.lineItems,
                  photoUrls: values.photoUrls,
                  notes: values.notes,
                };
                if (mode === 'edit') await update({ id, body }).unwrap();
                else await resubmit({ id, body }).unwrap();
                setMode('view');
              } catch {
                Alert.alert('Could not save', 'Please check your connection and try again.');
              }
            }}
          />
          <View style={styles.cancelEditWrap}>
            <Button title="Cancel editing" variant="secondary" onPress={() => setMode('view')} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <StatusChip status={data.status} />
      <Field label="Site" value={data.site.name} />
      {data.demandRequest && <Field label="Linked Demand" value={`#${data.demandRequest.id.slice(-6)} (${data.demandRequest.status})`} />}
      <LineItems items={data.lineItems} />
      <PhotoGallery label="Photos" urls={data.photoUrls} />
      {data.notes && <Field label="Notes" value={data.notes} />}
      {data.status === 'rejected' && data.rejectionReason && <Field label="Rejection reason" value={data.rejectionReason} danger />}

      <View style={styles.actions}>
        {data.status === 'pending' && (
          <>
            <Button title="Edit" onPress={() => setMode('edit')} />
            <Button
              title="Cancel request"
              variant="danger"
              loading={cancelling}
              onPress={() => confirmCancel(() => cancel(id).unwrap(), () => router.back())}
            />
          </>
        )}
        {data.status === 'rejected' && <Button title="Resubmit" onPress={() => setMode('resubmit')} />}
      </View>
    </ScrollView>
  );
}

// ─── Shared bits ────────────────────────────────────────────────────────────

function confirmCancel(action: () => Promise<unknown>, onDone: () => void) {
  Alert.alert('Cancel this request?', 'This cannot be undone.', [
    { text: 'Keep it', style: 'cancel' },
    {
      text: 'Cancel request',
      style: 'destructive',
      onPress: async () => {
        try {
          await action();
          onDone();
        } catch {
          Alert.alert('Could not cancel', 'Please check your connection and try again.');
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

function DiffField({
  label,
  original,
  approved,
  unit,
  changed,
}: {
  label: string;
  original: string;
  approved: string | null;
  unit?: string;
  changed: boolean;
}) {
  const suffix = unit ? ` ${unit}` : '';
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      {approved !== null && changed ? (
        <Text style={styles.fieldValue}>
          <Text style={styles.strikethrough}>{original}{suffix}</Text> → <Text style={styles.approvedValue}>{approved}{suffix}</Text>
        </Text>
      ) : (
        <Text style={styles.fieldValue}>
          {(approved ?? original)}
          {suffix}
        </Text>
      )}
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
  strikethrough: { textDecorationLine: 'line-through', color: Brand.textMuted },
  approvedValue: { color: Brand.green, fontWeight: '700' },
  actions: { gap: 12, marginTop: 12 },
  cancelEditWrap: { paddingHorizontal: 20, paddingBottom: 40 },
});
