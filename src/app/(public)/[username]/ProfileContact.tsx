import Link from 'next/link';
import { Linkedin, Mail, Phone } from 'lucide-react';

interface Props {
  linkedin: string | null;
  /** null cuando el visitante no inició sesión: esos datos ni siquiera se consultan. */
  contact: { phone: string | null; contactEmail: string | null } | null;
  loginHref: string;
}

const linkClass = 'text-gray-800 underline underline-offset-2 hover:text-gray-600';

export function ProfileContact({ linkedin, contact, loginHref }: Props) {
  if (contact && !linkedin && !contact.phone && !contact.contactEmail) return null;

  return (
    <section className="mb-8 rounded-xl bg-card p-6 shadow-md md:p-8">
      <h2 className="mb-4 text-xl font-bold text-gray-800">Contacto</h2>
      <ul className="space-y-3 text-gray-700">
        {contact?.contactEmail && (
          <li className="flex items-center gap-2">
            <Mail className="h-4 w-4 shrink-0 text-gray-500" />
            <a href={`mailto:${contact.contactEmail}`} className={`${linkClass} break-all`}>
              {contact.contactEmail}
            </a>
          </li>
        )}
        {contact?.phone && (
          <li className="flex items-center gap-2">
            <Phone className="h-4 w-4 shrink-0 text-gray-500" />
            <a href={`tel:${contact.phone.replace(/[^\d+]/g, '')}`} className={linkClass}>
              {contact.phone}
            </a>
          </li>
        )}
        {linkedin && (
          <li className="flex items-center gap-2">
            <Linkedin className="h-4 w-4 shrink-0 text-gray-500" />
            <a href={linkedin} target="_blank" rel="noopener noreferrer" className={linkClass}>
              LinkedIn
            </a>
          </li>
        )}
        {!contact && (
          <li>
            <Link href={loginHref} className={linkClass}>
              Inicia sesión para ver el contacto
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}
