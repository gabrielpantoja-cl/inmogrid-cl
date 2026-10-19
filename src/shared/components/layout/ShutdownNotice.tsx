'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarX } from 'lucide-react';
import { Button } from '@/shared/components/ui/primitives/button';

/**
 * Aviso de cierre del sitio — el dominio inmogrid.cl no se renueva y
 * vence el 2027-04-09 (según NIC Chile). Se muestra una vez por visitante;
 * al cerrarlo se recuerda en localStorage. Después de la fecha de cierre
 * no se muestra (el sitio ya no estará en línea).
 */
const STORAGE_KEY = 'inmogrid-shutdown-notice-dismissed';
const SHUTDOWN_DATE = new Date('2027-04-09T23:59:59-03:00');

export default function ShutdownNotice() {
  const [open, setOpen] = useState(false);

  const dismiss = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, new Date().toISOString());
    } catch {
      // sin persistencia: se volverá a mostrar en la próxima visita
    }
    setOpen(false);
  }, []);

  useEffect(() => {
    if (Date.now() > SHUTDOWN_DATE.getTime()) return;
    try {
      if (localStorage.getItem(STORAGE_KEY)) return;
    } catch {
      // localStorage bloqueado (modo privado): mostrar igual
    }
    setOpen(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, dismiss]);

  if (!open) return null;

  // Mismo estilo dark intencional que CookieConsentBanner, para que el
  // contraste no dependa del tema del browser. z-index sobre el banner.
  return (
    <div
      role="presentation"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shutdown-notice-title"
        className="w-full max-w-md rounded-lg border-2 border-primary bg-neutral-950 p-6 text-white shadow-2xl"
      >
        <div className="mb-3 flex items-center gap-2">
          <CalendarX className="h-5 w-5 text-primary" />
          <h2 id="shutdown-notice-title" className="font-semibold text-white">
            inmogrid.cl dejará de funcionar
          </h2>
        </div>
        <p className="mb-3 text-sm text-neutral-300">
          Este sitio dejará de estar disponible el <strong className="text-white">9 de abril de 2027</strong>,
          fecha en que vence el dominio inmogrid.cl, que no será renovado.
        </p>
        <p className="mb-5 text-sm text-neutral-300">
          Si tienes publicaciones o información que quieras conservar, te recomendamos
          guardarla antes de esa fecha. Gracias por haber sido parte de la comunidad.
        </p>
        <Button
          onClick={dismiss}
          className="w-full bg-primary font-semibold text-gray-900 hover:bg-primary/90"
        >
          Entendido
        </Button>
      </div>
    </div>
  );
}
