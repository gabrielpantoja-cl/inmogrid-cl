'use client';

import type { ReactNode } from 'react';
import { openPoll } from '../config';

/** Isla cliente para que el banner (server component) abra el modal de la encuesta. */
export function OpenPollButton({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <button type="button" onClick={openPoll} className={className}>
      {children}
    </button>
  );
}
