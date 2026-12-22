import { professionLabel } from '@/shared/constants/professions';

export interface DirectoryProfile {
  id: string;
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
  profession: string | null;
  tagline: string | null;
  company: string | null;
  commune: string | null;
  region: string | null;
}

/** "NOMBRE APELLIDO" → "Nombre Apellido". Solo cambia nombres escritos por completo en mayúsculas. */
export function displayName(name: string): string {
  const isAllCaps = name === name.toLocaleUpperCase('es-CL') && name !== name.toLocaleLowerCase('es-CL');
  if (!isAllCaps || !name.trim().includes(' ')) return name;
  return name
    .toLocaleLowerCase('es-CL')
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep: string, letter: string) => sep + letter.toLocaleUpperCase('es-CL'));
}

type CompletenessFields = Pick<
  DirectoryProfile,
  'profession' | 'tagline' | 'commune' | 'company' | 'avatarUrl'
>;

/** La profesión pesa más que todo el resto junto: es lo que se busca en el directorio. */
export function completeness(p: CompletenessFields): number {
  return (
    (p.profession ? 8 : 0) +
    (p.tagline ? 2 : 0) +
    (p.commune ? 2 : 0) +
    (p.company ? 1 : 0) +
    (p.avatarUrl ? 1 : 0)
  );
}

/** Más completos primero; a igual puntaje se conserva el orden de entrada (más recientes primero). */
export function sortByCompleteness<T extends CompletenessFields>(profiles: T[]): T[] {
  return [...profiles].sort((a, b) => completeness(b) - completeness(a));
}

function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Todas las palabras buscadas deben aparecer en algún dato visible del perfil. */
export function filterProfessionals(
  profiles: DirectoryProfile[],
  { query, profession }: { query: string; profession: string }
): DirectoryProfile[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return profiles.filter((p) => {
    if (profession && p.profession !== profession) return false;
    const haystack = normalize(
      [p.fullName, p.username, professionLabel(p.profession), p.tagline, p.company, p.commune, p.region]
        .filter(Boolean)
        .join(' ')
    );
    return words.every((w) => haystack.includes(w));
  });
}

/** Profesiones presentes, con su cantidad, para el selector. */
export function professionCounts(
  profiles: DirectoryProfile[]
): Array<{ code: string; label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const { profession } of profiles) {
    if (profession) counts.set(profession, (counts.get(profession) ?? 0) + 1);
  }
  return [...counts]
    .map(([code, count]) => ({ code, label: professionLabel(code) ?? code, count }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}
