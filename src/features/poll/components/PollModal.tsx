'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { OPEN_POLL_EVENT, SHUTDOWN_DATE, isPollClosed } from '../config';
import { PollCard } from './PollCard';

/**
 * Modal de la encuesta de continuidad ("¿debe seguir inmogrid.cl?").
 * Reemplaza al aviso de cierre de solo lectura (2026-12-04).
 *
 * Aparece solo:
 *   - si el visitante no ha votado, y
 *   - nunca lo cerró, o lo cerró con "Ahora no" hace más de 7 días.
 * Siempre se puede abrir desde el banner (evento OPEN_POLL_EVENT).
 * No se auto-abre en /encuesta (la página ya muestra la encuesta) ni
 * después del cierre de la votación.
 */
const DISMISSED_KEY = 'inmogrid-poll-dismissed-at';
const VOTED_KEY = 'inmogrid-poll-voted';
const REMIND_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

function shouldAutoOpen(): boolean {
  if (isPollClosed()) return false;
  try {
    if (localStorage.getItem(VOTED_KEY)) return false;
    const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY));
    return !dismissedAt || Date.now() - dismissedAt > REMIND_AFTER_MS;
  } catch {
    return true; // localStorage bloqueado (modo privado): mostrar igual
  }
}

function remember(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // sin persistencia: se volverá a mostrar en la próxima visita
  }
}

export function PollModal() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const close = useCallback(() => {
    remember(DISMISSED_KEY, String(Date.now()));
    setOpen(false);
  }, []);

  useEffect(() => {
    if (Date.now() > SHUTDOWN_DATE.getTime()) return;
    if (pathname !== '/encuesta' && shouldAutoOpen()) setOpen(true);

    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_POLL_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_POLL_EVENT, onOpen);
    // Solo al montar: no queremos re-evaluar en cada navegación.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, close]);

  if (!open) return null;

  // Estilo dark intencional (igual que CookieConsentBanner) para que el
  // contraste no dependa del tema del browser. z-index sobre el banner.
  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[110] flex items-center justify-center overflow-y-auto bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shutdown-poll-title"
        className="my-auto w-full max-w-md rounded-lg border-2 border-primary bg-neutral-950 p-6 shadow-2xl"
      >
        <PollCard
          titleId="shutdown-poll-title"
          onDismiss={close}
          onVoted={() => remember(VOTED_KEY, new Date().toISOString())}
        />
      </div>
    </div>
  );
}
