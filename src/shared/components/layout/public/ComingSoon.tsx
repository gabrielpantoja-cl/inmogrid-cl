import type { ReactNode } from 'react';
import Link from 'next/link';

/**
 * Página placeholder para secciones sin contenido. Sin formulario de
 * "avísame": no había dónde guardar los correos y prometía un aviso que
 * nunca iba a llegar (roadmap P0 #2).
 */
interface ComingSoonProps {
  title: string;
  description: string;
  icon: ReactNode;
}

export function ComingSoon({ title, description, icon }: ComingSoonProps) {
  return (
    <main className="max-w-3xl mx-auto px-4 md:px-8 py-16">
      <div className="text-center">
        <span className="inline-flex w-16 h-16 rounded-2xl bg-primary/15 text-primary items-center justify-center mb-6">
          {icon}
        </span>

        <h1 className="text-3xl md:text-4xl font-bold text-gray-900">{title}</h1>
        <p className="mt-3 text-gray-600 text-base md:text-lg max-w-2xl mx-auto">
          {description}
        </p>
        <p className="mt-4 inline-block text-xs font-semibold uppercase tracking-wider text-muted-foreground bg-muted px-3 py-1 rounded-full">
          Próximamente
        </p>
      </div>

      <div className="mt-8 text-center">
        <Link
          href="/"
          className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
        >
          ← Volver al inicio
        </Link>
      </div>
    </main>
  );
}
