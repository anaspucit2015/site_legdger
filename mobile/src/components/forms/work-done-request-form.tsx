import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TextField } from '@/components/text-field';
import { SelectField } from '@/components/select-field';
import { PhotoPicker } from '@/components/photo-picker';
import { Button } from '@/components/button';
import { useSiteOptions } from '@/hooks/use-site-options';
import { isPositiveDecimal } from '@/lib/validation';
import { Brand } from '@/constants/theme';

export interface WorkDoneFormValues {
  siteId: string;
  description: string;
  quantity: string;
  unit: string;
  rate: string;
  amount: string;
  photoUrls: string[];
  // Photos picked while offline, not yet uploaded — see photo-picker.tsx.
  pendingPhotos: { localUri: string; fileName: string; fileType: string }[];
}

export function WorkDoneRequestForm({
  mode,
  initial,
  submitting,
  submitLabel,
  onSubmit,
}: {
  mode: 'create' | 'edit' | 'resubmit';
  initial?: { siteName: string } & Omit<WorkDoneFormValues, 'pendingPhotos'>;
  submitting: boolean;
  submitLabel: string;
  onSubmit: (values: WorkDoneFormValues) => void;
}) {
  const { options: siteOptions, isLoading: sitesLoading } = useSiteOptions();

  const [siteId, setSiteId] = useState(initial?.siteId ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [quantity, setQuantity] = useState(initial?.quantity ?? '');
  const [unit, setUnit] = useState(initial?.unit ?? '');
  const [rate, setRate] = useState(initial?.rate ?? '');
  const [amount, setAmount] = useState(initial?.amount ?? '');
  const [photoUrls, setPhotoUrls] = useState<string[]>(initial?.photoUrls ?? []);
  const [pendingPhotos, setPendingPhotos] = useState<WorkDoneFormValues['pendingPhotos']>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (mode === 'create' && !siteId) next.siteId = 'Choose a site';
    if (!description.trim()) next.description = 'Required';
    if (!unit.trim()) next.unit = 'Required';
    if (!isPositiveDecimal(quantity)) next.quantity = 'Enter a number greater than 0';
    if (!isPositiveDecimal(rate)) next.rate = 'Enter a number greater than 0';
    if (!isPositiveDecimal(amount)) next.amount = 'Enter a number greater than 0';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit() {
    if (!validate()) return;
    onSubmit({ siteId, description: description.trim(), quantity, unit: unit.trim(), rate, amount, photoUrls, pendingPhotos });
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

      <TextField
        label="Description"
        placeholder="What work was done"
        value={description}
        onChangeText={setDescription}
        multiline
        error={errors.description}
      />

      <View style={styles.row}>
        <View style={styles.flex1}>
          <TextField
            label="Quantity"
            placeholder="0"
            keyboardType="decimal-pad"
            value={quantity}
            onChangeText={setQuantity}
            error={errors.quantity}
          />
        </View>
        <View style={styles.flex1}>
          <TextField label="Unit" placeholder="e.g. cft" value={unit} onChangeText={setUnit} error={errors.unit} />
        </View>
      </View>

      <View style={styles.row}>
        <View style={styles.flex1}>
          <TextField
            label="Rate"
            placeholder="0"
            keyboardType="decimal-pad"
            value={rate}
            onChangeText={setRate}
            error={errors.rate}
          />
        </View>
        <View style={styles.flex1}>
          <TextField
            label="Amount"
            placeholder="0"
            keyboardType="decimal-pad"
            value={amount}
            onChangeText={setAmount}
            error={errors.amount}
          />
        </View>
      </View>

      <PhotoPicker
        label="Photos"
        initialUrls={initial?.photoUrls}
        onChange={setPhotoUrls}
        onUploadingChange={setUploadingPhotos}
        onPendingChange={setPendingPhotos}
      />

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
  row: { flexDirection: 'row', gap: 12 },
  flex1: { flex: 1 },
  readonlyField: { gap: 6 },
  readonlyLabel: { fontSize: 14, fontWeight: '600', color: Brand.textSecondary },
  readonlyValue: { fontSize: 16, color: Brand.textPrimary, paddingVertical: 6 },
});
