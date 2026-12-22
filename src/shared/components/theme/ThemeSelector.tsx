'use client';

import { useId } from 'react';
import { ComputerDesktopIcon, MoonIcon, SunIcon } from '@heroicons/react/24/outline';
import { useTheme } from '@/shared/hooks/useTheme';
import type { ThemePreference } from '@/shared/lib/theme';

const OPTIONS: { value: ThemePreference; label: string; Icon: typeof SunIcon }[] = [
  { value: 'light', label: 'Claro', Icon: SunIcon },
  { value: 'dark', label: 'Oscuro', Icon: MoonIcon },
  { value: 'system', label: 'Sistema', Icon: ComputerDesktopIcon },
];

/** Selector Claro / Oscuro / Sistema para los menús. Radios nativos: teclado incluido. */
export function ThemeSelector() {
  const { preference, setPreference } = useTheme();
  const name = useId();
  return (
    <fieldset className="px-4 py-2">
      <legend className="mb-1 text-xs text-gray-500">Tema</legend>
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-gray-100 p-1">
        {OPTIONS.map(({ value, label, Icon }) => (
          <label
            key={value}
            className="flex cursor-pointer flex-col items-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] text-gray-600 has-[:checked]:bg-card has-[:checked]:font-medium has-[:checked]:text-gray-900 has-[:checked]:shadow-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-primary"
          >
            <input
              type="radio"
              name={name}
              value={value}
              checked={preference === value}
              onChange={() => setPreference(value)}
              className="sr-only"
            />
            <Icon className="h-4 w-4" aria-hidden />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
