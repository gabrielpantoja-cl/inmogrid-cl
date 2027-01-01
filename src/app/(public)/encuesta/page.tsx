import type { Metadata } from 'next';
import { PollCard } from '@/features/poll';

export const metadata: Metadata = {
  title: '¿Debe seguir inmogrid.cl?',
  description:
    'inmogrid.cl podría cerrar el 9 de abril de 2027. Vota si quieres que el sitio siga funcionando.',
  robots: { index: false, follow: true },
  alternates: { canonical: 'https://inmogrid.cl/encuesta' },
};

export default function EncuestaPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-8 md:py-12">
      <div className="rounded-lg border-2 border-primary bg-neutral-950 p-6 shadow-xl md:p-8">
        <PollCard titleId="encuesta-title" />
      </div>
      <p className="mt-4 text-center text-xs text-gray-500">
        Un voto por persona. Puedes cambiarlo hasta el cierre de la votación (25 de marzo de 2027).
      </p>
    </div>
  );
}
