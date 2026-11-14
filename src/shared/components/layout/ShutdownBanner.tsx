import { AlertTriangle } from 'lucide-react';

/**
 * Banner permanente de cierre del sitio. Complementa a ShutdownNotice (modal
 * que se muestra una sola vez): este no se puede cerrar, aparece en todas las
 * páginas y queda fijo arriba al hacer scroll.
 *
 * Su altura es fija y vive en la CSS var `--banner-h` (globals.css). Todos los
 * elementos sticky del sitio (TopBar, PublicHeader, sidebar de AppShell,
 * tabs del foro, etc.) suman `var(--banner-h)` a su `top` para quedar debajo.
 * El texto es de una sola línea por breakpoint para no romper esa altura.
 */
export function ShutdownBanner() {
  return (
    <div
      role="status"
      className="sticky top-0 z-50 flex h-[var(--banner-h)] w-full items-center justify-center gap-2 overflow-hidden whitespace-nowrap border-b-2 border-gray-900 bg-primary px-3 text-sm font-bold text-gray-900 shadow-md md:text-base"
    >
      <AlertTriangle className="h-5 w-5 shrink-0 motion-safe:animate-pulse" aria-hidden="true" />
      <span className="truncate md:hidden">Sitio cierra el 9 de abril de 2027</span>
      <span className="hidden truncate md:inline">
        inmogrid.cl dejará de funcionar el <span className="underline decoration-2 underline-offset-2">9 de abril de 2027</span>
        <span className="hidden lg:inline">, fecha en que vence el dominio.</span>
        <span className="hidden 2xl:inline"> Guarda tu información antes de esa fecha.</span>
      </span>
    </div>
  );
}
