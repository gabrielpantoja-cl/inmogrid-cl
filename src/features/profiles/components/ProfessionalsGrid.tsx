'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { MapPin, Search, X } from 'lucide-react';
import { professionLabel } from '@/shared/constants/professions';
import {
  displayName,
  filterProfessionals,
  professionCounts,
  type DirectoryProfile,
} from '../lib/directory';

interface Props {
  profiles: DirectoryProfile[];
}

export function ProfessionalsGrid({ profiles }: Props) {
  const [query, setQuery] = useState('');
  const [profession, setProfession] = useState('');

  const professions = useMemo(() => professionCounts(profiles), [profiles]);
  const filtered = useMemo(
    () => filterProfessionals(profiles, { query, profession }),
    [profiles, query, profession]
  );
  const hasFilters = query.trim() !== '' || profession !== '';

  const clear = () => {
    setQuery('');
    setProfession('');
  };

  return (
    <>
      <div className="mb-3 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar profesionales"
            placeholder="Nombre, profesión, empresa o comuna"
            className="w-full rounded-md border border-gray-300 bg-card py-3 pl-10 pr-10 text-sm placeholder-gray-400 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Borrar búsqueda"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <select
          value={profession}
          onChange={(e) => setProfession(e.target.value)}
          aria-label="Filtrar por profesión"
          className="rounded-md border border-gray-300 bg-card px-3 py-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary sm:w-64"
        >
          <option value="">Todas las profesiones</option>
          {professions.map(({ code, label, count }) => (
            <option key={code} value={code}>
              {label} ({count})
            </option>
          ))}
        </select>
      </div>

      <p className="mb-4 text-sm text-gray-500" role="status">
        {hasFilters
          ? `${filtered.length} de ${profiles.length} personas`
          : `${profiles.length} ${profiles.length === 1 ? 'persona' : 'personas'} en el directorio`}
      </p>

      {filtered.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-medium text-gray-600">
            {hasFilters ? 'Nadie coincide con esta búsqueda' : 'Aún no hay perfiles públicos'}
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clear}
              className="mt-3 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <li key={p.id}>
              <ProfessionalCard profile={p} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ProfessionalCard({ profile }: { profile: DirectoryProfile }) {
  const name = displayName(profile.fullName || profile.username);
  const detail = profile.tagline || profile.company;
  const place = profile.commune || profile.region;

  return (
    <Link
      href={`/${profile.username}`}
      className="flex h-full items-center gap-4 rounded-lg border border-gray-200 bg-card p-4 transition-all hover:border-primary/50 hover:shadow-sm"
    >
      {profile.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={profile.avatarUrl}
          alt=""
          referrerPolicy="no-referrer"
          className="h-14 w-14 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gray-200 text-lg font-medium text-gray-600">
          {name[0]?.toUpperCase()}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="truncate font-semibold text-gray-900">{name}</h2>
        {profile.profession && (
          <p className="text-sm font-medium text-gray-700">{professionLabel(profile.profession)}</p>
        )}
        {detail && <p className="mt-0.5 line-clamp-2 text-sm text-gray-500">{detail}</p>}
        {place && (
          <p className="mt-1 flex items-center gap-1 text-xs text-gray-500">
            <MapPin className="h-3 w-3 shrink-0" />
            <span className="truncate">{place}</span>
          </p>
        )}
      </div>
    </Link>
  );
}
