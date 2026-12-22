'use client';

import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import type { PollChoice } from '../config';

interface Props {
  onVote: (choice: PollChoice) => void;
  submitting: boolean;
  currentVote?: PollChoice | null;
}

const OPTIONS: Array<{ value: PollChoice; label: string }> = [
  { value: 'yes', label: 'Sí, quiero que inmogrid.cl continúe' },
  { value: 'no', label: 'No, me da lo mismo si cierra' },
];

/**
 * Paso de votación en dos tiempos: el visitante elige una alternativa
 * (radio) y recién al pulsar "Enviar mi voto" se registra. Así un clic
 * accidental no cuenta como voto.
 */
export function PollVoteStep({ onVote, submitting, currentVote }: Props) {
  const [selected, setSelected] = useState<PollChoice | null>(currentVote ?? null);
  const unchanged = Boolean(currentVote) && selected === currentVote;

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (selected && !unchanged) onVote(selected);
      }}
    >
      <fieldset className="space-y-3" disabled={submitting}>
        <legend className="sr-only">Elige una alternativa</legend>
        {OPTIONS.map(({ value, label }) => {
          const checked = selected === value;
          return (
            <label
              key={value}
              className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border-2 px-4 py-3 text-sm font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/70 md:text-base ${
                checked
                  ? 'border-primary bg-primary/15 text-white'
                  : 'border-neutral-600 text-neutral-200 hover:border-neutral-400 hover:bg-neutral-900'
              }`}
            >
              <input
                type="radio"
                name="poll-choice"
                value={value}
                checked={checked}
                onChange={() => setSelected(value)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                  checked ? 'border-primary bg-primary text-primary-foreground' : 'border-neutral-500'
                }`}
              >
                {checked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              {label}
            </label>
          );
        })}
      </fieldset>

      <button
        type="submit"
        disabled={!selected || unchanged || submitting}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40 md:text-base"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {submitting ? 'Enviando…' : currentVote ? 'Cambiar mi voto' : 'Enviar mi voto'}
      </button>
      {!selected && (
        <p className="text-center text-xs text-neutral-500">Elige una alternativa para enviar tu voto.</p>
      )}
    </form>
  );
}
