import postgres from 'postgres';

declare global {
  // eslint-disable-next-line no-var
  var _neonDb: postgres.Sql | undefined;
}

/**
 * Los datos de `referenciales` y `conservadores` se leen desde el schema
 * `neon_mirror` de Supabase (copia de Neon). Se usa `DATABASE_URL`
 * (pooler de transacciones, puerto 6543), por eso `prepare: false`.
 * `REFERENCIALES_DATABASE_URL` permite apuntar a otra base si hiciera falta.
 */
function createNeonClient(): postgres.Sql {
  const url = process.env.REFERENCIALES_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Add it to .env.local for development or Vercel env vars for production.'
    );
  }
  return postgres(url, {
    ssl: 'require',
    max: 5,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
  });
}

/**
 * Lazy-initialized client singleton for the referenciales mirror.
 * Defers connection creation until first use to avoid build-time errors
 * when the database URL is not available (e.g., during `next build`).
 */
export function getNeonDb(): postgres.Sql {
  if (!global._neonDb) {
    global._neonDb = createNeonClient();
  }
  return global._neonDb;
}

/**
 * Tests the referenciales mirror connection with a simple SELECT 1 query.
 * Returns status and response time in milliseconds.
 */
export async function testNeonConnection(): Promise<{
  status: 'up' | 'down';
  responseTime: number;
  error?: string;
}> {
  const start = Date.now();
  try {
    const sql = getNeonDb();
    await sql`SELECT 1 as test`;
    return { status: 'up', responseTime: Date.now() - start };
  } catch (err) {
    return {
      status: 'down',
      responseTime: Date.now() - start,
      error: err instanceof Error ? err.message : 'Unknown error',
    };
  }
}
