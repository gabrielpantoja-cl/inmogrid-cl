-- Un usuario con sesión deja de leer por REST los datos de contacto de otros
-- perfiles (email, phone, contact_email, address). La app los lee con Prisma.
-- Requiere desplegado el código que usa SESSION_PROFILE_COLUMNS en vez de
-- select('*'). Idempotente. Una columna nueva necesita su propio GRANT.
--
-- Rollback:
--   GRANT SELECT ON public.profiles TO authenticated;

BEGIN;

REVOKE SELECT ON public.profiles FROM authenticated;
GRANT SELECT (
  id, username, full_name, avatar_url, bio, profession, company, region, commune,
  website, linkedin, tagline, cover_image_url, location, identity_tags,
  external_links, is_public_profile, role, created_at, updated_at
) ON public.profiles TO authenticated;

COMMIT;
