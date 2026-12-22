/**
 * Server-side Supabase Auth helpers for Server Components and Route Handlers.
 *
 * Usage:
 *   import { requireAuth, getUser, getProfile } from '@/shared/lib/supabase/auth'
 *
 * - getUser()            → returns the authenticated User or null (no redirect)
 * - getProfile(userId)   → fetches the profiles row for a given user id
 * - requireAuth()        → returns the User or redirects to /auth/login
 */

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { createClient } from '@/shared/lib/supabase/server'
import { SESSION_PROFILE_COLUMNS, type SessionProfile } from '@/shared/lib/supabase/profile-columns'
import { loginPath, PATH_HEADER } from '@/shared/lib/safe-redirect'
import { type User } from '@supabase/supabase-js'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type InmogridProfile = SessionProfile

/**
 * Mínimo que considera "perfil profesional completo" para las vistas
 * premium. Hoy basta con tener `profession` seteado (el enum ProfessionType
 * cubre los roles relevantes: TASADOR_PERITO, PERITO_JUDICIAL,
 * CORREDOR_PROPIEDADES, etc). Cuando se construya la UI de ProfessionalProfile
 * esto podrá endurecerse exigiendo specialty[] y yearsExperience.
 */
export function isProfessionalProfileComplete(
  profile: Pick<InmogridProfile, 'profession'> | null | undefined
): boolean {
  return !!profile?.profession
}

/**
 * Normaliza el chequeo de rol admin. `admin` y `superadmin` se consideran
 * ambos admin; `user` y cualquier otro valor no. Single source of truth —
 * usar SIEMPRE este helper en vez de comparar strings sueltas.
 */
export function isAdminRole(role: string | null | undefined): boolean {
  return role === 'admin' || role === 'superadmin'
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Returns the currently authenticated Supabase user, or null if there is no
 * active session. Safe to call from Server Components and Route Handlers.
 */
export async function getUser(): Promise<User | null> {
  const supabase = await createClient()
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return null
  }

  return user
}

/**
 * Fetches a single profiles row by user id.
 * Returns null if the profile does not exist.
 */
export async function getProfile(userId: string): Promise<InmogridProfile | null> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('profiles')
    .select(SESSION_PROFILE_COLUMNS)
    .eq('id', userId)
    .single()
  return data ?? null
}

/**
 * Enforces authentication for a Server Component or Route Handler.
 * Redirects the user to /auth/login if there is no active session,
 * otherwise returns the authenticated User object.
 */
export async function requireAuth(): Promise<User> {
  const user = await getUser()
  if (!user) {
    // Vuelve a la página pedida después de iniciar sesión
    redirect(loginPath((await headers()).get(PATH_HEADER)))
  }
  return user
}

/**
 * Requiere sesión activa + rol admin (o superadmin). Usar solo en Server
 * Components y Route Handlers (ejecuta en Node runtime, no en edge).
 *
 * Flujo:
 *   - Sin sesión           → redirect a /auth/login (heredado de requireAuth)
 *   - Sin rol admin        → redirect a /?error=admin_required
 *                            (la UI renderiza un banner al ver ese flag)
 *   - Sesión + admin       → retorna { user, profile }
 *
 * Usado por `/admin/blog/*` (gestión del blog) y por los handlers de
 * `/api/posts/*`.
 */
export async function requireAdmin(): Promise<{
  user: User
  profile: InmogridProfile
}> {
  const user = await requireAuth()
  const profile = await getProfile(user.id)
  if (!profile || !isAdminRole(profile.role)) {
    redirect('/?error=admin_required')
  }
  return { user, profile }
}

/**
 * Requiere sesión activa + un perfil profesional completo. Usar solo en
 * Server Components (ejecuta en Node runtime, no en edge).
 *
 * Flujo:
 *   - Sin sesión           → redirect a /auth/login
 *   - Sin perfil profesional completo → redirect a /perfil con
 *     ?complete=professional para que la UI muestre un banner.
 *   - Sesión + profesional → retorna { user, profile }.
 */
export async function requireProfessionalProfile(): Promise<{
  user: User
  profile: InmogridProfile
}> {
  const user = await requireAuth()
  const profile = await getProfile(user.id)
  if (!profile || !isProfessionalProfileComplete(profile)) {
    redirect('/perfil?complete=professional')
  }
  return { user, profile }
}
