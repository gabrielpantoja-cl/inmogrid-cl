/** Preferencia de tema de la persona. Se guarda solo en su navegador. */
export type ThemePreference = 'light' | 'dark' | 'system';

export const THEME_STORAGE_KEY = 'inmogrid-theme';
export const THEME_COLOR = { light: '#ffffff', dark: '#1A1712' } as const;

const DARK_QUERY = '(prefers-color-scheme: dark)';

/**
 * Script en línea del <head>: pone la clase `dark` antes del primer pintado,
 * para que no haya un destello blanco. Debe resolver igual que `resolveIsDark`.
 */
export const THEME_INIT_SCRIPT = `(function(){var t=null;try{t=localStorage.getItem('${THEME_STORAGE_KEY}')}catch(e){}document.documentElement.classList.toggle('dark',t==='dark'||(t!=='light'&&matchMedia('${DARK_QUERY}').matches))})()`;

export function parsePreference(value: string | null): ThemePreference {
  return value === 'light' || value === 'dark' ? value : 'system';
}

// Respaldo en memoria: con el almacenamiento bloqueado, la elección dura la visita.
let memory: string | null = null;
const listeners = new Set<() => void>();

export function getPreference(): ThemePreference {
  try {
    return parsePreference(localStorage.getItem(THEME_STORAGE_KEY) ?? memory);
  } catch {
    return parsePreference(memory);
  }
}

export function resolveIsDark(): boolean {
  const preference = getPreference();
  return preference === 'dark' || (preference === 'system' && window.matchMedia(DARK_QUERY).matches);
}

function applyTheme(): void {
  const isDark = resolveIsDark();
  document.documentElement.classList.toggle('dark', isDark);
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) => meta.setAttribute('content', isDark ? THEME_COLOR.dark : THEME_COLOR.light));
  listeners.forEach((notify) => notify());
}

export function setPreference(preference: ThemePreference): void {
  memory = preference;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Almacenamiento bloqueado: queda el respaldo en memoria.
  }
  applyTheme();
}

export function subscribeTheme(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

/** Sigue los cambios del sistema operativo y de otras pestañas. */
export function watchTheme(): () => void {
  const media = window.matchMedia(DARK_QUERY);
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      memory = null;
      applyTheme();
    }
  };
  media.addEventListener('change', applyTheme);
  window.addEventListener('storage', onStorage);
  applyTheme();
  return () => {
    media.removeEventListener('change', applyTheme);
    window.removeEventListener('storage', onStorage);
  };
}
