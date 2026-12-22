-- Permiso explícito para mostrar los datos de contacto en el perfil público.
-- Apagado por defecto. La app lo lee con Prisma, así que no se agrega GRANT
-- para la API REST. Idempotente. Aplicado en Supabase el 2026-12-22.
--
-- Rollback (con el código anterior ya desplegado):
--   ALTER TABLE public.profiles DROP COLUMN show_contact;

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS show_contact boolean NOT NULL DEFAULT false;
