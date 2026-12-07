import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Brand } from '@/constants/theme';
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
            placeholderTextColor={Brand.textMuted}
            value={row.item}
            onChangeText={(t) => update(index, { item: t })}
          />
          <TextInput
            style={[styles.input, styles.qtyInput]}
            placeholder="Qty"
            placeholderTextColor={Brand.textMuted}
            keyboardType="decimal-pad"
            value={row.quantity}
            onChangeText={(t) => update(index, { quantity: t })}
          />
          <TextInput
            style={[styles.input, styles.unitInput]}
            placeholder="Unit"
            placeholderTextColor={Brand.textMuted}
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
  label: { fontSize: 14, fontWeight: '600', color: Brand.textSecondary },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    color: Brand.textPrimary,
    backgroundColor: Brand.white,
  },
  itemInput: { flex: 3 },
  qtyInput: { flex: 1.3 },
  unitInput: { flex: 1.3 },
  removeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F6E1DA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: Brand.rust, fontSize: 18, fontWeight: '700' },
  error: { fontSize: 12, color: Brand.rust },
  addBtn: {
    minHeight: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Brand.navy,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { color: Brand.navy, fontWeight: '600', fontSize: 14 },
});
