import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { LineItem } from '@/types/requests';

export function LineItemsEditor({
  items,
  onChange,
  errors,
}: {
  items: LineItem[];
  onChange: (items: LineItem[]) => void;
  errors?: string | null;
}) {
  function update(index: number, patch: Partial<LineItem>) {
    onChange(items.map((it, i) => (i === index ? { ...it, ...patch } : it)));
  }

  function remove(index: number) {
    onChange(items.filter((_, i) => i !== index));
  }

  function add() {
    onChange([...items, { item: '', quantity: '', unit: '' }]);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Item Lines</Text>

      {items.map((row, index) => (
        <View key={index} style={styles.row}>
          <TextInput
            style={[styles.input, styles.itemInput]}
            placeholder="Item"
            placeholderTextColor="#9AA0A6"
            value={row.item}
            onChangeText={(t) => update(index, { item: t })}
          />
          <TextInput
            style={[styles.input, styles.qtyInput]}
            placeholder="Qty"
            placeholderTextColor="#9AA0A6"
            keyboardType="decimal-pad"
            value={row.quantity}
            onChangeText={(t) => update(index, { quantity: t })}
          />
          <TextInput
            style={[styles.input, styles.unitInput]}
            placeholder="Unit"
            placeholderTextColor="#9AA0A6"
            value={row.unit}
            onChangeText={(t) => update(index, { unit: t })}
          />
          <Pressable style={styles.removeBtn} onPress={() => remove(index)}>
            <Text style={styles.removeText}>×</Text>
          </Pressable>
        </View>
      ))}

      {errors ? <Text style={styles.error}>{errors}</Text> : null}

      <Pressable style={styles.addBtn} onPress={add}>
        <Text style={styles.addText}>+ Add line item</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  label: { fontSize: 14, fontWeight: '600', color: '#3C4043' },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D5D8DC',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    color: '#1C1E21',
    backgroundColor: '#ffffff',
  },
  itemInput: { flex: 3 },
  qtyInput: { flex: 1.3 },
  unitInput: { flex: 1.3 },
  removeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FBE2E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: '#B3261E', fontSize: 18, fontWeight: '700' },
  error: { fontSize: 12, color: '#c0392b' },
  addBtn: {
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#208AEF',
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { color: '#208AEF', fontWeight: '600', fontSize: 14 },
});
