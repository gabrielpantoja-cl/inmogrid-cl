import { AlertTriangle } from 'lucide-react';
import { OpenPollButton } from './OpenPollButton';

/**
 * Banner permanente de cierre del sitio + acceso a la encuesta de continuidad.
 * No se puede cerrar, aparece en todas las páginas y queda fijo arriba.
 * "Vota" abre PollModal vía OPEN_POLL_EVENT.
 *
 * Su altura es fija y vive en la CSS var `--banner-h` (globals.css). Todos los
 * elementos sticky del sitio (TopBar, PublicHeader, sidebar de AppShell,
 * tabs del foro, etc.) suman `var(--banner-h)` a su `top` para quedar debajo.
 * El texto es de una sola línea por breakpoint para no romper esa altura.
 */
const voteBtn =
  'shrink-0 rounded-full bg-gray-900 px-3 py-1 text-xs font-bold text-primary shadow hover:bg-gray-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900 md:text-sm';

export function ShutdownBanner() {
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex h-[var(--banner-h)] w-full items-center justify-center gap-2 overflow-hidden whitespace-nowrap border-b-2 border-gray-900 bg-primary px-3 text-sm font-bold text-primary-foreground shadow-md md:text-base"
    >
      <AlertTriangle className="h-5 w-5 shrink-0 motion-safe:animate-pulse" aria-hidden="true" />
      <span className="truncate md:hidden">Cierra el 9-abr-2027. ¿Debe seguir?</span>
      <span className="hidden truncate md:inline">
        inmogrid.cl dejará de funcionar el <span className="underline decoration-2 underline-offset-2">9 de abril de 2027</span>
        <span className="hidden lg:inline">. ¿Quieres que siga?</span>
      </span>
      <OpenPollButton className={voteBtn}>
        <span className="md:hidden">Vota</span>
        <span className="hidden md:inline">Vota aquí →</span>
      </OpenPollButton>
    </div>
  );
}
