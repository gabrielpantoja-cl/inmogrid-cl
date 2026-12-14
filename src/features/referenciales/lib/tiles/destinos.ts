/**
 * Portado de sig.gabrielpantoja.cl (commit 8dee765), `src/lib/destinos.ts`
 * (solo `parseDestinos`). Un código de destino SII es una letra mayúscula.
 */
const CODE_RE = /^[A-Z]$/;
const MAX_CODES = 20;

/** Lista de códigos sin repetidos, ordenada; lo inválido se descarta. Nunca lanza. */
export function parseDestinos(raw: string | null): string[] {
  if (!raw) return [];
  const codes = new Set<string>();
  for (const part of raw.split(',')) {
    const code = part.trim();
    if (CODE_RE.test(code)) codes.add(code);
  }
  return [...codes].sort().slice(0, MAX_CODES);
}
