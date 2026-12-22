import { createClient } from '@/shared/lib/supabase/client';
import { LOGIN_NEXT_COOKIE } from '@/shared/lib/safe-redirect';

/**
 * Inicia sesión con Google y recuerda a dónde volver (por defecto, la página
 * actual). Único punto de entrada al login: no llamar a `signInWithOAuth` directo.
 *
 * El destino viaja en una cookie y no en `redirectTo`, porque Supabase exige que
 * esa URL calce con su lista de permitidas y un `?next=` puede dejarla fuera.
 * `/auth/callback` valida el valor antes de usarlo.
 */
export async function signInWithGoogle(next?: string) {
  const { pathname, search, hash, origin, protocol } = window.location;
  const target = next ?? `${pathname}${search}${hash}`;
  const secure = protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${LOGIN_NEXT_COOKIE}=${encodeURIComponent(target)}; Path=/auth/callback; Max-Age=600; SameSite=Lax${secure}`;

  return createClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: `${origin}/auth/callback` },
  });
}
