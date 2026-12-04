'use client';

import type { PollResults as Results } from '../config';

function pct(n: number, total: number): number {
  return total === 0 ? 0 : Math.round((n / total) * 100);
}

function daysUntil(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

function Bar({ label, n, total, highlight }: { label: string; n: number; total: number; highlight: boolean }) {
  const p = pct(n, total);
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className={highlight ? 'font-semibold text-white' : 'text-neutral-300'}>{label}</span>
        <span className="tabular-nums text-neutral-300">
          <strong className="text-white">{p}%</strong> · {n}
        </span>
      </div>
      <div
        className="h-3 w-full overflow-hidden rounded-full bg-neutral-800"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={p}
      >
        <div
          className={`h-full rounded-full ${highlight ? 'bg-primary' : 'bg-neutral-500'} motion-safe:transition-[width] motion-safe:duration-700`}
          style={{ width: `${p}%` }}
        />
      </div>
    </div>
  );
}

interface Props {
  results: Results;
  onChangeVote?: () => void;
}

export function PollResults({ results, onChangeVote }: Props) {
  const { yes, no, total, verified, myVote, isClosed, closesAt } = results;
  const leader = yes === no ? null : yes > no ? 'yes' : 'no';
  const days = daysUntil(closesAt);

  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <Bar label="Sí, que continúe" n={yes} total={total} highlight={leader !== 'no'} />
        <Bar label="No, me da lo mismo" n={no} total={total} highlight={leader === 'no'} />
      </div>

      <p className="text-xs text-neutral-400">
        {total} {total === 1 ? 'voto' : 'votos'} en total
        {verified.yes + verified.no > 0 && (
          <> · De usuarios registrados: {verified.yes} Sí · {verified.no} No</>
        )}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-400">
        <span>{isClosed ? 'La votación cerró.' : `Faltan ${days} ${days === 1 ? 'día' : 'días'} para decidir.`}</span>
        {myVote && (
          <span>
            Tu voto: <strong className="text-white">{myVote === 'yes' ? 'Sí' : 'No'}</strong>
            {!isClosed && onChangeVote && (
              <>
                {' '}
                (<button type="button" onClick={onChangeVote} className="underline hover:text-white">cambiar</button>)
              </>
            )}
          </span>
        )}
      </div>
    </div>
  );
}
