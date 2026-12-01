import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
}

export function GrnForm({
  mode,
  initial,
  submitting,
  submitLabel,
  onSubmit,
}: {
  mode: 'create' | 'edit' | 'resubmit';
  initial?: { siteName: string } & GrnFormValues;
  submitting: boolean;
  submitLabel: string;
  onSubmit: (values: GrnFormValues) => void;
}) {
  const { options: siteOptions, isLoading: sitesLoading } = useSiteOptions();

  const [siteId, setSiteId] = useState(initial?.siteId ?? '');
  const [demandRequestId, setDemandRequestId] = useState<string>(initial?.demandRequestId ?? '');
  const [lineItems, setLineItems] = useState<LineItem[]>(initial?.lineItems ?? [{ item: '', quantity: '', unit: '' }]);
  const [photoUrls, setPhotoUrls] = useState<string[]>(initial?.photoUrls ?? []);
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
        onSelect={setDemandRequestId}
        disabled={!effectiveSiteId || demandsLoading}
      />

      <LineItemsEditor items={lineItems} onChange={setLineItems} errors={errors.lineItems} />

      <PhotoPicker
        label="Photos"
        initialUrls={initial?.photoUrls}
        onChange={setPhotoUrls}
        onUploadingChange={setUploadingPhotos}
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
});
