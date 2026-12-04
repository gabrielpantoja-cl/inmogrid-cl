'use client';

import { useCallback, useEffect, useState } from 'react';
import { POLL_SLUG, type PollChoice, type PollResults } from '../config';

const ENDPOINT = `/api/public/poll/${POLL_SLUG}`;

async function readError(res: Response): Promise<string> {
  const body = (await res.json().catch(() => null)) as { error?: string } | null;
  return body?.error ?? 'No se pudo completar. Intenta de nuevo.';
}

export function usePoll(enabled: boolean = true) {
  const [results, setResults] = useState<PollResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(ENDPOINT, { cache: 'no-store' });
      if (!res.ok) throw new Error(await readError(res));
      setResults((await res.json()) as PollResults);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar la encuesta');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (enabled && !results) void refresh();
  }, [enabled, results, refresh]);

  const vote = useCallback(async (choice: PollChoice): Promise<boolean> => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ choice }),
      });
      if (!res.ok) throw new Error(await readError(res));
      setResults((await res.json()) as PollResults);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo registrar el voto');
      return false;
    } finally {
      setSubmitting(false);
    }
  }, []);

  const sendComment = useCallback(
    async (comment: string, contact: string, website: string): Promise<boolean> => {
      setSubmitting(true);
      setError(null);
      try {
        const res = await fetch(ENDPOINT, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ comment, contact, website }),
        });
        if (!res.ok) throw new Error(await readError(res));
        setResults((prev) => (prev ? { ...prev, myCommentSent: true } : prev));
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo enviar el comentario');
        return false;
      } finally {
        setSubmitting(false);
      }
    },
    [],
  );

  return { results, loading, submitting, error, refresh, vote, sendComment };
}
