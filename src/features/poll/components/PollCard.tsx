'use client';

import { useState } from 'react';
import { Loader2, Vote } from 'lucide-react';
import { usePoll } from '../hooks/usePoll';
import { isPollClosed, type PollChoice } from '../config';
import { PollVoteStep } from './PollVoteStep';
import { PollResults } from './PollResults';
import { PollCommentForm } from './PollCommentForm';
import { PollPie } from './PollPie';

interface Props {
  /** Si se pasa, muestra "Ahora no" en el paso de votación (uso en modal). */
  onDismiss?: () => void;
  /** Se llama cuando el visitante vota (para que el modal deje de reaparecer). */
  onVoted?: (choice: PollChoice) => void;
  titleId?: string;
}

/**
 * Encuesta de continuidad del sitio: votar → ver resultados → comentario
 * opcional. Estilo dark intencional (igual que el aviso anterior) para que el
 * contraste no dependa del tema. La torta con quién va ganando se ve siempre,
 * también antes de votar (decisión 2026-12-06).
 */
export function PollCard({ onDismiss, onVoted, titleId = 'poll-title' }: Props) {
  const { results, loading, submitting, error, vote, sendComment } = usePoll();
  const [changing, setChanging] = useState(false);

  const closed = results?.isClosed ?? isPollClosed();
  const showResults = Boolean(results && (closed || (results.myVote && !changing)));

  const handleVote = async (choice: PollChoice) => {
    if (await vote(choice)) {
      setChanging(false);
      onVoted?.(choice);
    }
  };

  return (
    <div className="space-y-4 text-white">
      <div>
        <div className="mb-2 flex items-center gap-2">
          <Vote className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <h2 id={titleId} className="font-semibold text-white">
            {closed ? 'Resultado: ¿debe seguir inmogrid.cl?' : '¿Quieres que inmogrid.cl siga funcionando?'}
          </h2>
        </div>
        <p className="text-sm text-neutral-300">
          El sitio podría cerrar el <strong className="text-white">9 de abril de 2027</strong>, cuando vence el
          dominio. Lo mantengo solo y sin fines de lucro: <strong className="text-white">tu voto
          decide si lo renuevo</strong>.
        </p>
      </div>

      {!results && loading && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-6 w-6 animate-spin text-neutral-400" aria-label="Cargando" />
        </div>
      )}

      {results && showResults && (
        <>
          <PollResults results={results} onChangeVote={() => setChanging(true)} />
          {results.myVote && (
            <PollCommentForm
              onSubmit={sendComment}
              submitting={submitting}
              alreadySent={results.myCommentSent}
            />
          )}
        </>
      )}

      {results && !showResults && (
        <>
          {!changing && <PollPie results={results} />}
          <PollVoteStep onVote={handleVote} submitting={submitting} currentVote={results.myVote} />
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}

      {(changing || onDismiss) && (
        <div className="text-center">
          <button
            type="button"
            onClick={changing ? () => setChanging(false) : onDismiss}
            className="text-sm text-neutral-400 underline-offset-2 hover:text-white hover:underline"
          >
            {changing ? 'Cancelar' : showResults ? 'Cerrar' : 'Ahora no'}
          </button>
        </div>
      )}
    </div>
  );
}
