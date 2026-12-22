'use client';

import { useState } from 'react';
import { COMMENT_MAX, CONTACT_MAX } from '../config';

interface Props {
  onSubmit: (comment: string, contact: string, website: string) => Promise<boolean>;
  submitting: boolean;
  alreadySent: boolean;
}

export function PollCommentForm({ onSubmit, submitting, alreadySent }: Props) {
  const [comment, setComment] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState('');
  const [sent, setSent] = useState(alreadySent);

  if (sent) {
    return (
      <p className="rounded-md border border-neutral-800 bg-neutral-900 p-3 text-sm text-neutral-300">
        Gracias por tu mensaje, lo voy a leer con calma.{' '}
        <button type="button" onClick={() => setSent(false)} className="underline hover:text-white">
          Escribir otro
        </button>
      </p>
    );
  }

  const canSend = comment.trim().length > 0 || contact.trim().length > 0;

  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!canSend) return;
        if (await onSubmit(comment, contact, website)) setSent(true);
      }}
    >
      <label htmlFor="poll-comment" className="block text-sm font-medium text-white">
        ¿Algo que quieras decirme?
      </label>
      <textarea
        id="poll-comment"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={COMMENT_MAX}
        rows={3}
        placeholder="Consulta, sugerencia, idea, lo que se te ocurra… (opcional)"
        className="w-full resize-y rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm text-white placeholder:text-neutral-500 focus:border-primary focus:outline-none"
      />
      <input
        type="text"
        value={contact}
        onChange={(e) => setContact(e.target.value)}
        maxLength={CONTACT_MAX}
        placeholder="Email o contacto, si quieres respuesta (opcional)"
        aria-label="Email o contacto (opcional)"
        className="w-full rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm text-white placeholder:text-neutral-500 focus:border-primary focus:outline-none"
      />
      {/* Honeypot: invisible para personas, lo llenan bots */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0"
      />
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-neutral-500">Solo lo leo yo, no se publica.</span>
        <button
          type="submit"
          disabled={!canSend || submitting}
          className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          Enviar
        </button>
      </div>
    </form>
  );
}
