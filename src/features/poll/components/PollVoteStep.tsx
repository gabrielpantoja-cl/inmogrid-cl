'use client';

import type { PollChoice } from '../config';

interface Props {
  onVote: (choice: PollChoice) => void;
  submitting: boolean;
  currentVote?: PollChoice | null;
}

export function PollVoteStep({ onVote, submitting, currentVote }: Props) {
  const base =
    'w-full rounded-lg border-2 px-4 py-3 text-left text-sm font-semibold transition-colors disabled:opacity-60 md:text-base';

  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={submitting}
        onClick={() => onVote('yes')}
        aria-pressed={currentVote === 'yes'}
        className={`${base} border-primary bg-primary text-gray-900 hover:bg-primary/90`}
      >
        Sí, quiero que inmogrid.cl continúe
      </button>
      <button
        type="button"
        disabled={submitting}
        onClick={() => onVote('no')}
        aria-pressed={currentVote === 'no'}
        className={`${base} border-neutral-600 bg-transparent text-white hover:border-neutral-400 hover:bg-neutral-900`}
      >
        No, me da lo mismo si cierra
      </button>
    </div>
  );
}
