-- Encuesta de continuidad del sitio ("¿Debe seguir inmogrid.cl?")
-- Ejecutar en Supabase SQL Editor ANTES del deploy que agrega /api/public/poll.
-- Idempotente y aditivo: no toca tablas existentes (compatible con degux.cl).

-- 1. Tabla
CREATE TABLE IF NOT EXISTS site_poll_votes (
  id          TEXT        PRIMARY KEY DEFAULT gen_random_uuid()::text,
  poll_slug   TEXT        NOT NULL,
  choice      TEXT        NOT NULL CHECK (choice IN ('yes', 'no')),
  voter_id    TEXT        NOT NULL,              -- UUID de la cookie httpOnly inmogrid_voter
  user_id     UUID        NULL REFERENCES profiles(id) ON DELETE SET NULL,
  ip_hash     TEXT        NOT NULL,              -- sha256(ip + salt); nunca la IP en claro
  comment     TEXT        NULL CHECK (char_length(comment) <= 5000), -- mensajes de hasta 1000, concatenados
  contact     TEXT        NULL CHECK (char_length(contact) <= 200),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Índices: un voto por navegador y un voto por cuenta (parcial)
CREATE UNIQUE INDEX IF NOT EXISTS site_poll_votes_poll_slug_voter_id_key
  ON site_poll_votes (poll_slug, voter_id);

CREATE UNIQUE INDEX IF NOT EXISTS site_poll_votes_poll_slug_user_id_key
  ON site_poll_votes (poll_slug, user_id)
  WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS site_poll_votes_poll_slug_choice_idx
  ON site_poll_votes (poll_slug, choice);

-- 3. updated_at (la función set_updated_at() ya existe desde 2026-06-11-appraisals.sql;
--    se redefine igual por si este script corre en una base sin ella)
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'set_site_poll_votes_updated_at'
      AND tgrelid = 'site_poll_votes'::regclass
  ) THEN
    CREATE TRIGGER set_site_poll_votes_updated_at
      BEFORE UPDATE ON site_poll_votes
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
  END IF;
END;
$$;

-- 4. RLS activado SIN policies: solo el servidor (Prisma, rol postgres) accede.
--    Los comentarios y contactos nunca son legibles vía PostgREST/anon key.
ALTER TABLE site_poll_votes ENABLE ROW LEVEL SECURITY;

-- Verificación
-- SELECT choice, count(*), count(user_id) AS verificados
-- FROM site_poll_votes WHERE poll_slug = 'continuidad-2027' GROUP BY choice;
