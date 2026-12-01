import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

export interface SelectOption<T extends string> {
  value: T;
  label: string;
  sublabel?: string;
}

export function SelectField<T extends string>({
  label,
  placeholder,
  value,
  options,
  onSelect,
  error,
  disabled,
}: {
  label: string;
  placeholder: string;
  value: T | null;
  options: SelectOption<T>[];
  onSelect: (value: T) => void;
  error?: string | null;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        style={[styles.field, error && styles.fieldError, disabled && styles.fieldDisabled]}
        onPress={() => !disabled && setOpen(true)}
      >
        <Text style={selected ? styles.valueText : styles.placeholderText}>
          {selected ? selected.label : placeholder}
        </Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)} />
        <View style={styles.sheet}>
          <Text style={styles.sheetTitle}>{label}</Text>
          <FlatList
            data={options}
            keyExtractor={(item) => item.value}
            style={{ maxHeight: 360 }}
            ItemSeparatorComponent={() => <View style={styles.separator} />}
            renderItem={({ item }) => (
              <Pressable
                style={styles.option}
                onPress={() => {
                  onSelect(item.value);
                  setOpen(false);
                }}
              >
                <Text style={styles.optionLabel}>{item.label}</Text>
                {item.sublabel ? <Text style={styles.optionSublabel}>{item.sublabel}</Text> : null}
              </Pressable>
            )}
            ListEmptyComponent={<Text style={styles.empty}>Nothing to choose from.</Text>}
          />
          <Pressable style={styles.cancel} onPress={() => setOpen(false)}>
            <Text style={styles.cancelText}>Cancel</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: '#3C4043' },
  field: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D5D8DC',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
    backgroundColor: '#ffffff',
  },
  fieldError: { borderColor: '#c0392b' },
  fieldDisabled: { opacity: 0.5 },
  valueText: { fontSize: 16, color: '#1C1E21' },
  placeholderText: { fontSize: 16, color: '#9AA0A6' },
  error: { fontSize: 12, color: '#c0392b' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: '#ffffff', borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, gap: 8 },
  sheetTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8 },
  separator: { height: 1, backgroundColor: '#EEE' },
  option: { paddingVertical: 14 },
  optionLabel: { fontSize: 16, color: '#1C1E21' },
  optionSublabel: { fontSize: 13, color: '#8A8F98', marginTop: 2 },
  empty: { paddingVertical: 20, textAlign: 'center', color: '#8A8F98' },
  cancel: { marginTop: 8, paddingVertical: 14, alignItems: 'center' },
  cancelText: { fontSize: 16, color: '#208AEF', fontWeight: '600' },
});
