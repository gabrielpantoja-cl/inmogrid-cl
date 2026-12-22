'use client';

import { useSyncExternalStore } from 'react';
import {
  getPreference,
  resolveIsDark,
  setPreference,
  subscribeTheme,
  type ThemePreference,
} from '@/shared/lib/theme';

export function useTheme() {
  const preference = useSyncExternalStore<ThemePreference>(subscribeTheme, getPreference, () => 'system');
  const isDark = useSyncExternalStore(subscribeTheme, resolveIsDark, () => false);
  return { preference, isDark, setPreference };
}
