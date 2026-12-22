/** Cookie de corta vida que recuerda la página de origen durante el viaje a Google. */
export const LOGIN_NEXT_COOKIE = 'inmogrid-login-next';

/** Header interno con la ruta pedida; lo escribe el middleware en cada request. */
export const PATH_HEADER = 'x-inmogrid-path';

// Volver a estas rutas después del login no tiene sentido o crea un bucle.
const NOT_A_DESTINATION = /^\/(auth|api|login)(\/|$)/;

/**
 * Normaliza un destino `?next=` a una ruta interna.
 *
 * Concatenar `origin + next` sin validar es un open redirect:
 * `next=@evil.com` produce `https://inmogrid.cl@evil.com`, cuyo host es evil.com.
 */
export function safeNextPath(raw: string | null | undefined, origin: string, fallback = '/'): string {
  if (!raw || !raw.startsWith('/')) return fallback;
  try {
    const url = new URL(raw, origin);
    if (url.origin !== new URL(origin).origin) return fallback;
    // `/.//evil.com` se normaliza a `//evil.com`, que el navegador lee como otro host
    if (url.pathname.startsWith('//') || NOT_A_DESTINATION.test(url.pathname)) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}

// Solo sirve para comparar orígenes cuando no hay un request a mano.
const ANY_ORIGIN = 'https://inmogrid.cl';

/** `/auth/login`, con `?next=` si la ruta es un destino válido distinto de la portada. */
export function loginPath(next: string | null | undefined): string {
  const safe = safeNextPath(next, ANY_ORIGIN);
  return safe === '/' ? '/auth/login' : `/auth/login?next=${encodeURIComponent(safe)}`;
}
