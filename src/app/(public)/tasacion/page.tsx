import type { Metadata } from 'next';
import { TasacionClient } from './TasacionClient';

const titulo = 'Tasación gratuita online de propiedades en Chile';
const descripcion =
  'Estima gratis el valor en UF de una casa, departamento o terreno en Chile, comparándolo con transacciones reales inscritas en el Conservador de Bienes Raíces.';
const url = 'https://inmogrid.cl/tasacion';

// Sin `canonical` propio, la página heredaría el del layout, que apunta a la
// portada, y Google no la indexaría por separado.
export const metadata: Metadata = {
  title: titulo,
  description: descripcion,
  alternates: { canonical: url },
  openGraph: {
    title: titulo,
    description: descripcion,
    url,
    siteName: 'inmogrid.cl',
    locale: 'es_CL',
    type: 'website',
    images: [{ url: '/images/og-image.jpg', width: 1200, height: 630, alt: titulo }],
  },
  twitter: {
    card: 'summary_large_image',
    title: titulo,
    description: descripcion,
    images: ['/images/og-image.jpg'],
  },
};

export default function TasacionPage() {
  return <TasacionClient />;
}
