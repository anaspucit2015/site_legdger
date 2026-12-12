export type DatePreset = 'daily' | 'weekly' | 'monthly' | 'custom';

export const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'daily',   label: 'Today'        },
  { value: 'weekly',  label: 'This Week'    },
  { value: 'monthly', label: 'This Month'   },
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
  return { from: '', to: '' };
}
