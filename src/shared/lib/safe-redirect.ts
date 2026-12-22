/**
 * Normaliza un destino `?next=` a una ruta interna.
 *
 * Concatenar `origin + next` sin validar es un open redirect:
 * `next=@evil.com` produce `https://inmogrid.cl@evil.com`, cuyo host es evil.com.
 */
export function safeNextPath(raw: string | null, origin: string, fallback = '/'): string {
  if (!raw || !raw.startsWith('/')) return fallback;
  try {
    const url = new URL(raw, origin);
    if (url.origin !== new URL(origin).origin) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
