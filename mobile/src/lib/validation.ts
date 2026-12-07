export function isPositiveDecimal(value: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!/^\d+(\.\d{1,4})?$/.test(trimmed)) return false;
  return parseFloat(trimmed) > 0;
}
