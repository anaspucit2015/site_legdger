import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { TextField } from '@/components/text-field';
import { SelectField } from '@/components/select-field';
import { LineItemsEditor } from '@/components/line-items-editor';
import { PhotoPicker } from '@/components/photo-picker';
import { Button } from '@/components/button';
import { useSiteOptions } from '@/hooks/use-site-options';
import { useListApprovedDemandRequestsForSiteQuery } from '@/api/demandRequestsApi';
import { isPositiveDecimal } from '@/lib/validation';
import { Brand } from '@/constants/theme';
import type { LineItem } from '@/types/requests';

export interface GrnFormValues {
  siteId: string;
  demandRequestId?: string;
  lineItems: LineItem[];
  photoUrls: string[];
  notes?: string;
  // Photos picked while offline, not yet uploaded — see photo-picker.tsx.
  pendingPhotos: { localUri: string; fileName: string; fileType: string }[];
}

export function GrnForm({
  mode,
  initial,
  submitting,
  submitLabel,
  onSubmit,
}: {
  mode: 'create' | 'edit' | 'resubmit';
  initial?: { siteName: string } & Omit<GrnFormValues, 'pendingPhotos'>;
  submitting: boolean;
  submitLabel: string;
  onSubmit: (values: GrnFormValues) => void;
}) {
  const { options: siteOptions, isLoading: sitesLoading } = useSiteOptions();

  const [siteId, setSiteId] = useState(initial?.siteId ?? '');
  const [demandRequestId, setDemandRequestId] = useState<string>(initial?.demandRequestId ?? '');
  const [lineItems, setLineItems] = useState<LineItem[]>(initial?.lineItems ?? [{ item: '', quantity: '', unit: '' }]);
  const [photoUrls, setPhotoUrls] = useState<string[]>(initial?.photoUrls ?? []);
  const [pendingPhotos, setPendingPhotos] = useState<GrnFormValues['pendingPhotos']>([]);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const effectiveSiteId = mode === 'create' ? siteId : (initial?.siteId ?? '');
  const { data: approvedDemands, isLoading: demandsLoading } = useListApprovedDemandRequestsForSiteQuery(effectiveSiteId, {
    skip: !effectiveSiteId,
  });
  const demandOptions = (approvedDemands ?? []).map((d) => ({
    value: d.id,
    label: `Demand #${d.id.slice(-6)}`,
    sublabel: d.lineItems.map((li) => li.item).join(', '),
  }));
  const linkedDemand = (approvedDemands ?? []).find((d) => d.id === demandRequestId);

  function applyDemandLineItems(id: string) {
    const demand = (approvedDemands ?? []).find((d) => d.id === id);
    if (!demand) return;
    setLineItems(demand.lineItems.map((li) => ({ item: li.item, quantity: li.quantity, unit: li.unit })));
  }

  function handleSelectDemand(id: string) {
    const hasEnteredItems = lineItems.some((li) => li.item.trim() || li.quantity.trim());
    if (!hasEnteredItems) {
      setDemandRequestId(id);
      applyDemandLineItems(id);
      return;
    }
    Alert.alert(
      'Replace item lines?',
      "This Demand has its own item list. Use it to replace what you've entered, so you can just confirm quantities received?",
      [
        { text: 'Keep mine', style: 'cancel', onPress: () => setDemandRequestId(id) },
        { text: 'Use Demand items', onPress: () => { setDemandRequestId(id); applyDemandLineItems(id); } },
      ],
    );
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (mode === 'create' && !siteId) next.siteId = 'Choose a site';
    if (lineItems.length === 0) {
      next.lineItems = 'Add at least one line item';
    } else if (lineItems.some((li) => !li.item.trim() || !li.unit.trim() || !isPositiveDecimal(li.quantity))) {
      next.lineItems = 'Each line needs an item, a quantity greater than 0, and a unit';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit() {
    if (!validate()) return;
    onSubmit({
      siteId,
      demandRequestId: demandRequestId || undefined,
      lineItems: lineItems.map((li) => ({ item: li.item.trim(), quantity: li.quantity, unit: li.unit.trim() })),
      photoUrls,
      pendingPhotos,
      notes: notes.trim() || undefined,
    });
  }

  return (
    <View style={styles.form}>
      {mode === 'create' ? (
        <SelectField
          label="Site"
          placeholder={sitesLoading ? 'Loading sites…' : 'Choose a site'}
          value={siteId || null}
          options={siteOptions}
          onSelect={(v) => {
            setSiteId(v);
            setDemandRequestId('');
          }}
          error={errors.siteId}
          disabled={sitesLoading}
        />
      ) : (
        <View style={styles.readonlyField}>
          <Text style={styles.readonlyLabel}>Site</Text>
          <Text style={styles.readonlyValue}>{initial?.siteName}</Text>
        </View>
      )}

      <SelectField
        label="Link to an approved Demand (optional)"
        placeholder={!effectiveSiteId ? 'Choose a site first' : demandsLoading ? 'Loading…' : 'No Demand linked'}
        value={demandRequestId || null}
        options={demandOptions}
        onSelect={handleSelectDemand}
        disabled={!effectiveSiteId || demandsLoading}
      />
      {linkedDemand && (
        <Text style={styles.hint}>
          Lines below are pre-filled from this Demand — adjust quantities to match what was actually received.
        </Text>
      )}

      <LineItemsEditor items={lineItems} onChange={setLineItems} errors={errors.lineItems} />

      <PhotoPicker
        label="Photos"
        initialUrls={initial?.photoUrls}
        onChange={setPhotoUrls}
        onUploadingChange={setUploadingPhotos}
        onPendingChange={setPendingPhotos}
      />

      <TextField label="Notes (optional)" placeholder="Anything the supervisor should know" value={notes} onChangeText={setNotes} multiline />

      <Button
        title={submitLabel}
        onPress={handleSubmit}
        loading={submitting}
        disabled={uploadingPhotos || (mode === 'create' && sitesLoading)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, padding: 20, paddingBottom: 40 },
  readonlyField: { gap: 6 },
  readonlyLabel: { fontSize: 14, fontWeight: '600', color: Brand.textSecondary },
  readonlyValue: { fontSize: 16, color: Brand.textPrimary, paddingVertical: 6 },
  hint: { fontSize: 13, color: Brand.textSecondary, marginTop: -8 },
});
