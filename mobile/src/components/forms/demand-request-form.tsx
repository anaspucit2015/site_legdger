import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TextField } from '@/components/text-field';
import { SelectField } from '@/components/select-field';
import { LineItemsEditor } from '@/components/line-items-editor';
import { Button } from '@/components/button';
import { useSiteOptions } from '@/hooks/use-site-options';
import { useGetActiveVendorsQuery } from '@/api/vendorsApi';
import { isPositiveDecimal } from '@/lib/validation';
import { Brand } from '@/constants/theme';
import type { LineItem } from '@/types/requests';

export interface DemandFormValues {
  siteId: string;
  vendorId?: string;
  lineItems: LineItem[];
  notes?: string;
}

export function DemandRequestForm({
  mode,
  initial,
  submitting,
  submitLabel,
  onSubmit,
}: {
  mode: 'create' | 'edit' | 'resubmit';
  initial?: { siteName: string } & DemandFormValues;
  submitting: boolean;
  submitLabel: string;
  onSubmit: (values: DemandFormValues) => void;
}) {
  const { options: siteOptions, isLoading: sitesLoading } = useSiteOptions();
  const { data: vendors, isLoading: vendorsLoading } = useGetActiveVendorsQuery();
  const vendorOptions = (vendors ?? []).map((v) => ({ value: v.id, label: v.name }));

  const [siteId, setSiteId] = useState(initial?.siteId ?? '');
  const [vendorId, setVendorId] = useState<string>(initial?.vendorId ?? '');
  const [lineItems, setLineItems] = useState<LineItem[]>(initial?.lineItems ?? [{ item: '', quantity: '', unit: '' }]);
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});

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
      vendorId: vendorId || undefined,
      lineItems: lineItems.map((li) => ({ item: li.item.trim(), quantity: li.quantity, unit: li.unit.trim() })),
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
          onSelect={setSiteId}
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
        label="Vendor (optional)"
        placeholder={vendorsLoading ? 'Loading vendors…' : 'No vendor chosen'}
        value={vendorId || null}
        options={vendorOptions}
        onSelect={setVendorId}
        disabled={vendorsLoading}
      />

      <LineItemsEditor items={lineItems} onChange={setLineItems} errors={errors.lineItems} />

      <TextField label="Notes (optional)" placeholder="Anything the supervisor should know" value={notes} onChangeText={setNotes} multiline />

      <Button title={submitLabel} onPress={handleSubmit} loading={submitting} disabled={mode === 'create' && sitesLoading} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, padding: 20, paddingBottom: 40 },
  readonlyField: { gap: 6 },
  readonlyLabel: { fontSize: 14, fontWeight: '600', color: Brand.textSecondary },
  readonlyValue: { fontSize: 16, color: Brand.textPrimary, paddingVertical: 6 },
});
