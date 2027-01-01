-- Esquema mínimo para route.integration.test.ts: solo las columnas y llaves
-- foráneas que intervienen en la baja de cuenta, como están en producción.
-- Cargar únicamente en una base local desechable y vacía.

CREATE SCHEMA auth;
CREATE TABLE auth.users (id uuid PRIMARY KEY);

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
CREATE TABLE public.posts (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE
);
CREATE TABLE public.professional_profiles (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE
);
CREATE TABLE public.connections (
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE
);
CREATE TABLE public.audit_logs (
  user_id uuid NOT NULL REFERENCES public.profiles(id)
);
CREATE TABLE public.events (
  user_id uuid REFERENCES public.profiles(id)
);
CREATE TABLE public.contributions (
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reviewer_id uuid REFERENCES auth.users(id)
);
