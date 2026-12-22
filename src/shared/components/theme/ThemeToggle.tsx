'use client';

import { MoonIcon, SunIcon } from '@heroicons/react/24/outline';
import { useTheme } from '@/shared/hooks/useTheme';

/**
 * Botón de la barra superior: alterna claro y oscuro. El ícono se elige por
 * CSS, así ya es el correcto antes de que React hidrate.
 */
export function ThemeToggle() {
  const { isDark, setPreference } = useTheme();
  return (
    <button
      type="button"
      onClick={() => setPreference(isDark ? 'light' : 'dark')}
      aria-label="Modo oscuro"
      aria-pressed={isDark}
      title="Cambiar entre modo claro y oscuro"
      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
    >
      <MoonIcon className="h-5 w-5 dark:hidden" aria-hidden />
      <SunIcon className="hidden h-5 w-5 dark:block" aria-hidden />
    </button>
  );
}
