import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { TextField } from '@/components/text-field';
import { Button } from '@/components/button';
import { Brand } from '@/constants/theme';

export function RejectReasonModal({
  visible,
  submitting,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Reset when the user backs out, so the sheet starts blank next time it
  // opens — without resetting state from an effect driven by `visible`. A
  // confirmed submit intentionally leaves the text in place: if the reject
  // call fails, the caller keeps the modal open and the user shouldn't have
  // to retype their reason.
  function handleCancel() {
    setReason('');
    setError(null);
    onCancel();
  }

  function handleConfirm() {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('A reason is required.');
      return;
    }
    onConfirm(trimmed);
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={handleCancel}>
      <Pressable style={styles.backdrop} onPress={handleCancel} />
      <View style={styles.sheet}>
        <Text style={styles.title}>Reject this request</Text>
        <TextField
          label="Reason"
          placeholder="Why is this being rejected?"
          value={reason}
          onChangeText={(text) => {
            setReason(text);
            setError(null);
          }}
          error={error}
          multiline
          numberOfLines={3}
        />
        <View style={styles.actions}>
          <View style={styles.flex1}>
            <Button title="Cancel" variant="secondary" onPress={handleCancel} disabled={submitting} />
          </View>
          <View style={styles.flex1}>
            <Button title="Reject" variant="danger" onPress={handleConfirm} loading={submitting} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(27,58,92,0.4)' },
  sheet: { backgroundColor: Brand.white, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, gap: 16 },
  title: { fontSize: 16, fontWeight: '700', color: Brand.textPrimary },
  actions: { flexDirection: 'row', gap: 12 },
  flex1: { flex: 1 },
});
