import { CalendarX } from 'lucide-react';

/**
 * Banner permanente de cierre del sitio. Complementa a ShutdownNotice (modal
 * que se muestra una sola vez): este no se puede cerrar y aparece en todas
 * las páginas, para que quien ya descartó el modal siga viendo el aviso.
 * Va en el flujo normal (no sticky) para no desplazar los headers sticky
 * existentes (TopBar, PublicHeader, sidebar de AppShell con top-14).
 */
export function ShutdownBanner() {
  return (
    <div
      role="status"
      className="w-full border-b-2 border-primary bg-neutral-950 px-4 py-2 text-center text-xs text-neutral-200 sm:text-sm"
    >
      <CalendarX className="mr-1.5 inline-block h-4 w-4 align-text-bottom text-primary" aria-hidden="true" />
      inmogrid.cl dejará de funcionar el{' '}
      <strong className="text-white">9 de abril de 2027</strong>, fecha en que vence el dominio.
      <span className="hidden sm:inline"> Guarda la información que quieras conservar antes de esa fecha.</span>
    </div>
  );
}
