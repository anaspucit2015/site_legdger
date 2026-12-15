import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TextField } from '@/components/text-field';
import { PhotoPicker } from '@/components/photo-picker';
import { Button } from '@/components/button';
import { isPositiveDecimal } from '@/lib/validation';
import { Brand } from '@/constants/theme';
import type { ModifyApproveWorkDoneRequestBody } from '@/api/workDoneRequestsApi';

export function ModifyApproveForm({
  original,
  submitting,
  onCancel,
  onSubmit,
}: {
  original: { quantity: string; unit: string; rate: string; amount: string };
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (values: ModifyApproveWorkDoneRequestBody) => void;
}) {
  const [quantity, setQuantity] = useState(original.quantity);
  const [rate, setRate] = useState(original.rate);
  const [amount, setAmount] = useState(original.amount);
  const [inspectionNotes, setInspectionNotes] = useState('');
  const [inspectionPhotoUrls, setInspectionPhotoUrls] = useState<string[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!isPositiveDecimal(quantity)) next.quantity = 'Enter a number greater than 0';
    if (!isPositiveDecimal(rate)) next.rate = 'Enter a number greater than 0';
    if (!isPositiveDecimal(amount)) next.amount = 'Enter a number greater than 0';
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit() {
    if (!validate()) return;
    onSubmit({
      approvedQuantity: quantity,
      approvedRate: rate,
      approvedAmount: amount,
      inspectionNotes: inspectionNotes.trim() || undefined,
      inspectionPhotoUrls,
    });
  }

  return (
    <View style={styles.form}>
      <Text style={styles.sectionLabel}>Adjust the submitted values if needed</Text>

      <View style={styles.row}>
        <View style={styles.flex1}>
          <TextField
            label={`Quantity (${original.unit})`}
            keyboardType="decimal-pad"
            value={quantity}
            onChangeText={setQuantity}
            error={errors.quantity}
          />
        </View>
        <View style={styles.flex1}>
          <TextField label="Rate" keyboardType="decimal-pad" value={rate} onChangeText={setRate} error={errors.rate} />
        </View>
      </View>

      <TextField label="Amount" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} error={errors.amount} />

      <TextField
        label="Inspection notes"
        placeholder="Optional notes from your inspection"
        value={inspectionNotes}
        onChangeText={setInspectionNotes}
        multiline
      />

      <PhotoPicker label="Inspection photos" onChange={setInspectionPhotoUrls} onUploadingChange={setUploadingPhotos} />

      <Button title="Approve with changes" onPress={handleSubmit} loading={submitting} disabled={uploadingPhotos} />
      <Button title="Cancel" variant="secondary" onPress={onCancel} disabled={submitting} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, padding: 20, paddingBottom: 40 },
  row: { flexDirection: 'row', gap: 12 },
  flex1: { flex: 1 },
  sectionLabel: { fontSize: 14, color: Brand.textSecondary },
});
