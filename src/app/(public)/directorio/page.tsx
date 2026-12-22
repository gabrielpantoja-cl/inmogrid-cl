import type { Metadata } from 'next';
import Link from 'next/link';
import { prisma } from '@/shared/lib/prisma';
import { getUser } from '@/shared/lib/supabase/auth';
import { queryConservadoresDirectory } from '@/shared/lib/queries/referenciales';
import { ConservadoresGrid } from '@/features/conservadores/components/ConservadoresGrid';
import { ProfessionalsGrid } from '@/features/profiles/components/ProfessionalsGrid';
import { sortByCompleteness, type DirectoryProfile } from '@/features/profiles/lib/directory';

type DirectoryTab = 'profesionales' | 'conservadores';

interface Props {
  searchParams: Promise<{ tab?: string }>;
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { tab: rawTab } = await searchParams;
  const tab: DirectoryTab =
    rawTab === 'conservadores' ? 'conservadores' : 'profesionales';

  if (tab === 'conservadores') {
    return {
      title: 'Conservadores de Bienes Raíces · Directorio',
      description:
        'Directorio oficial de los 91 Conservadores de Bienes Raíces de Chile con información de contacto, jurisdicción y transacciones disponibles en inmogrid.cl.',
      alternates: { canonical: 'https://inmogrid.cl/directorio?tab=conservadores' },
    };
  }
  return {
    title: 'Directorio de profesionales inmobiliarios',
    description:
      'Encuentra tasadores, peritos, corredores de propiedades, arquitectos y abogados inmobiliarios en Chile. Busca por profesión, nombre o comuna.',
    alternates: { canonical: 'https://inmogrid.cl/directorio' },
  };
}

async function fetchProfessionals(): Promise<DirectoryProfile[]> {
  const profiles = await prisma.profile.findMany({
    take: 500,
    where: { isPublicProfile: true, username: { not: null } },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      username: true,
      fullName: true,
      avatarUrl: true,
      profession: true,
      tagline: true,
      company: true,
      commune: true,
      region: true,
    },
  });
  return sortByCompleteness(
    profiles.flatMap(({ username, ...rest }) => (username ? [{ ...rest, username }] : []))
  );
}

/**
 * Directorio unificado — fusiona `/comunidad` y `/conservadores` en una sola
 * ruta con tabs. Default: "Profesionales" (la comunidad, más social). El
 * tab "Conservadores" (CBR) es el otro directorio — ambos son catálogos
 * navegables de entidades del ecosistema inmobiliario chileno.
 *
 * Decisión 2B del sprint de reestructuración: default en profesionales
 * porque el usuario casual suele buscar gente antes que entidades legales.
 */
export default async function DirectorioPage({ searchParams }: Props) {
  const { tab: rawTab } = await searchParams;
  const tab: DirectoryTab =
    rawTab === 'conservadores' ? 'conservadores' : 'profesionales';

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-6 py-8">
      <header className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Directorio</h1>
        <p className="mt-2 text-gray-600 max-w-2xl">
          {tab === 'conservadores'
            ? 'Los 91 Conservadores de Bienes Raíces de Chile: contacto, jurisdicción y cantidad de transacciones disponibles en inmogrid.cl.'
            : 'Encuentra tasadores, peritos, corredores, arquitectos y abogados inmobiliarios en Chile.'}
        </p>
      </header>

      {/* Tabs — Links server-side para navegación con ?tab= */}
      <div
        role="tablist"
        aria-label="Secciones del directorio"
        className="flex items-center gap-1 border-b border-gray-200 mb-6"
      >
        <Link
          href="/directorio"
          role="tab"
          aria-selected={tab === 'profesionales'}
          className={`relative px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'profesionales'
              ? 'text-primary'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          Profesionales
          {tab === 'profesionales' && (
            <span className="absolute inset-x-2 -bottom-px h-0.5 bg-primary rounded-full" />
          )}
        </Link>
        <Link
          href="/directorio?tab=conservadores"
          role="tab"
          aria-selected={tab === 'conservadores'}
          className={`relative px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'conservadores'
              ? 'text-primary'
              : 'text-gray-500 hover:text-gray-900'
          }`}
        >
          Conservadores (CBR)
          {tab === 'conservadores' && (
            <span className="absolute inset-x-2 -bottom-px h-0.5 bg-primary rounded-full" />
          )}
        </Link>
      </div>

      {tab === 'conservadores' ? (
        <ConservadoresSection />
      ) : (
        <ProfesionalesSection />
      )}
    </div>
  );
}

async function ConservadoresSection() {
  const conservadores = await queryConservadoresDirectory();
  return <ConservadoresGrid conservadores={conservadores} />;
}

async function ProfesionalesSection() {
  const [profiles, viewer] = await Promise.all([fetchProfessionals(), getUser()]);
  const own = viewer
    ? await prisma.profile.findUnique({
        where: { id: viewer.id },
        select: { profession: true, commune: true, tagline: true },
      })
    : null;
  const isComplete = !!(own?.profession && own.commune && own.tagline);

  return (
    <>
      <ProfessionalsGrid profiles={profiles} />
      {!isComplete && <DirectoryInvite signedIn={!!viewer} />}
    </>
  );
}

function DirectoryInvite({ signedIn }: { signedIn: boolean }) {
  return (
    <aside className="mt-10 flex flex-col items-start gap-4 rounded-lg border border-primary/30 bg-primary/10 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="font-semibold text-gray-900">
          {signedIn ? 'Completa tu perfil' : '¿Trabajas en el rubro inmobiliario?'}
        </h2>
        <p className="mt-1 text-sm text-gray-700">
          {signedIn
            ? 'Agrega tu profesión, tu comuna y una frase para que te encuentren más fácil.'
            : 'Crea tu perfil gratis y aparece en este directorio.'}
        </p>
      </div>
      <Link
        href={signedIn ? '/perfil' : '/auth/login?next=/perfil'}
        className="shrink-0 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
      >
        {signedIn ? 'Completar perfil' : 'Crear perfil'}
      </Link>
    </aside>
  );
}
