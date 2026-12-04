import type { Metadata } from 'next';
import { requireAdmin } from '@/shared/lib/supabase/auth';
import prisma from '@/shared/lib/prisma';
import { POLL_CLOSES_AT, POLL_SLUG } from '@/features/poll';
import { getPollResults } from '@/features/poll/lib/server';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Encuesta · Resultados',
  robots: { index: false, follow: false },
};

const fmt = new Intl.DateTimeFormat('es-CL', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Santiago',
});

const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' });

function votesPerDay(votes: Array<{ choice: string; createdAt: Date }>) {
  const map = new Map<string, { yes: number; no: number }>();
  for (const v of votes) {
    const day = dayKey.format(v.createdAt); // YYYY-MM-DD
    const row = map.get(day) ?? { yes: 0, no: 0 };
    if (v.choice === 'yes') row.yes++;
    else row.no++;
    map.set(day, row);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 60)
    .map(([day, c]) => ({ day, ...c }));
}

function pct(n: number, total: number) {
  return total === 0 ? '0%' : `${Math.round((n / total) * 100)}%`;
}

export default async function EncuestaAdminPage() {
  await requireAdmin();

  const [results, comments, votes] = await Promise.all([
    getPollResults(POLL_SLUG, null, null),
    prisma.sitePollVote.findMany({
      where: { pollSlug: POLL_SLUG, OR: [{ comment: { not: null } }, { contact: { not: null } }] },
      orderBy: { updatedAt: 'desc' },
      select: {
        id: true,
        choice: true,
        comment: true,
        contact: true,
        updatedAt: true,
        user: { select: { fullName: true, username: true } },
      },
    }),
    prisma.sitePollVote.findMany({
      where: { pollSlug: POLL_SLUG },
      select: { choice: true, createdAt: true },
    }),
  ]);

  const perDay = votesPerDay(votes);
  const { yes, no, total, verified } = results;
  const vTotal = verified.yes + verified.no;

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 md:px-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">Encuesta de continuidad</h1>
        <p className="mt-1 text-sm text-gray-600">
          Votación abierta hasta {fmt.format(POLL_CLOSES_AT)}. Los comentarios son privados.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Sí, que continúe', value: yes, sub: pct(yes, total) },
          { label: 'No, me da lo mismo', value: no, sub: pct(no, total) },
          { label: 'Usuarios registrados', value: vTotal, sub: `${verified.yes} Sí · ${verified.no} No` },
        ].map((t) => (
          <div key={t.label} className="rounded-lg border border-gray-200 bg-white p-4">
            <p className="text-sm text-gray-600">{t.label}</p>
            <p className="text-3xl font-bold tabular-nums text-gray-900">{t.value}</p>
            <p className="text-sm text-gray-500">{t.sub}</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 font-semibold text-gray-900">Comentarios ({comments.length})</h2>
        {comments.length === 0 ? (
          <p className="text-sm text-gray-500">Aún no hay comentarios.</p>
        ) : (
          <ul className="space-y-3">
            {comments.map((c) => (
              <li key={c.id} className="rounded-lg border border-gray-200 bg-white p-4">
                <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  <span
                    className={`rounded px-2 py-0.5 font-semibold ${c.choice === 'yes' ? 'bg-primary/20 text-gray-900' : 'bg-gray-200 text-gray-700'}`}
                  >
                    {c.choice === 'yes' ? 'Sí' : 'No'}
                  </span>
                  <span>{fmt.format(c.updatedAt)}</span>
                  {c.user && <span>· {c.user.fullName ?? c.user.username} (registrado)</span>}
                  {c.contact && <span className="font-medium text-gray-700">· Contacto: {c.contact}</span>}
                </div>
                {c.comment && <p className="whitespace-pre-wrap text-sm text-gray-800">{c.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 font-semibold text-gray-900">Votos nuevos por día</h2>
        <table className="w-full max-w-sm text-sm">
          <thead>
            <tr className="border-b text-left text-gray-600">
              <th className="py-1">Día</th>
              <th className="py-1 text-right">Sí</th>
              <th className="py-1 text-right">No</th>
            </tr>
          </thead>
          <tbody>
            {perDay.map((d) => (
              <tr key={d.day} className="border-b border-gray-100">
                <td className="py-1">{d.day}</td>
                <td className="py-1 text-right tabular-nums">{d.yes}</td>
                <td className="py-1 text-right tabular-nums">{d.no}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-xs text-gray-500">Por fecha del primer voto; los cambios de voto no se cuentan como nuevos.</p>
      </section>
    </div>
  );
}
