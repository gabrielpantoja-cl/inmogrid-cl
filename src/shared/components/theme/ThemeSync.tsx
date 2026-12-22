'use client';

import { useEffect } from 'react';
import { watchTheme } from '@/shared/lib/theme';

/** Mantiene el tema al día con el sistema operativo y las demás pestañas. */
export function ThemeSync() {
  useEffect(() => watchTheme(), []);
  return null;
}
