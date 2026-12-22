-- Restringe el acceso directo por la API REST de Supabase a profiles y posts.
-- La app edita perfiles y posts con Prisma, que no usa estos roles.
-- Idempotente.
--
-- Rollback (reabre el acceso anterior):
--   GRANT SELECT, INSERT, UPDATE ON public.profiles TO anon, authenticated;
--   ALTER POLICY "Allow public read access for posts" ON public.posts USING (true);

BEGIN;

-- Nadie cambia su fila (incluida `role`) por REST.
REVOKE UPDATE ON public.profiles FROM anon, authenticated;

-- /auth/callback inserta solo estas columnas con la sesión del usuario.
REVOKE INSERT ON public.profiles FROM anon, authenticated;
GRANT INSERT (id, username, full_name, avatar_url) ON public.profiles TO authenticated;

-- El código solo lee profiles por REST con sesión iniciada.
REVOKE SELECT ON public.profiles FROM anon;

-- Los borradores dejan de ser legibles por REST.
ALTER POLICY "Allow public read access for posts" ON public.posts USING (published = true);

COMMIT;
