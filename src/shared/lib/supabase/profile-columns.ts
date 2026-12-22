/** Fila de `profiles` que se lee por REST con la sesión del usuario. */
export interface SessionProfile {
  id: string
  username: string | null
  full_name: string | null
  avatar_url: string | null
  role: string
  profession: string | null
}

/**
 * Columnas de `SessionProfile`. No usar `select('*')`: los roles de la API REST
 * no tienen permiso sobre email, phone, contact_email ni address, y pedirlas
 * hace fallar la consulta completa. Esos datos se leen con Prisma.
 */
export const SESSION_PROFILE_COLUMNS = 'id, username, full_name, avatar_url, role, profession'
