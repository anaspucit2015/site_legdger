import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

export function TextField({
  label,
  error,
  ...inputProps
}: TextInputProps & { label: string; error?: string | null }) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, error && styles.inputError]}
        placeholderTextColor="#9AA0A6"
        {...inputProps}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { fontSize: 14, fontWeight: '600', color: '#3C4043' },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: '#D5D8DC',
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    color: '#1C1E21',
    backgroundColor: '#ffffff',
  },
  inputError: { borderColor: '#c0392b' },
  error: { fontSize: 12, color: '#c0392b' },
});
