'use client';

import type { PollResults as Results } from '../config';
import { PollPie } from './PollPie';

function daysUntil(iso: string): number {
  return Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000));
}

interface Props {
  results: Results;
  onChangeVote?: () => void;
}

export function PollResults({ results, onChangeVote }: Props) {
  const { myVote, isClosed, closesAt } = results;
  const days = daysUntil(closesAt);

  return (
    <div className="space-y-4">
      <PollPie results={results} />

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
