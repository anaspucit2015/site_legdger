export type DatePreset = 'daily' | 'weekly' | 'monthly' | 'all' | 'custom';

const RELATIVE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'daily',   label: 'Today'      },
  { value: 'weekly',  label: 'This Week'  },
  { value: 'monthly', label: 'This Month' },
];

export const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  ...RELATIVE_PRESETS,
  { value: 'custom',  label: 'Custom Range' },
];

// 'all' sends no date filter at all. Only for reports whose endpoint treats
// "no dates" as "everything" -- NOT for vendor payments, where the backend
// falls back to the current month instead.
export const DATE_PRESETS_WITH_ALL: { value: DatePreset; label: string }[] = [
  ...RELATIVE_PRESETS,
  { value: 'all',     label: 'All Time'     },
  { value: 'custom',  label: 'Custom Range' },
];

export function getPresetDateRange(preset: DatePreset): { from: string; to: string } {
  const now   = new Date();
  const toStr = now.toISOString().slice(0, 10);
  if (preset === 'daily')   return { from: toStr, to: toStr };
  if (preset === 'weekly') {
    const monday = new Date(now);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    return { from: monday.toISOString().slice(0, 10), to: toStr };
  }
  if (preset === 'monthly') {
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    return { from, to: toStr };
  }
  // 'all' and 'custom' both start with an empty range; 'all' keeps it empty so
  // no date params are sent, 'custom' waits for the user to pick dates.
  return { from: '', to: '' };
}
