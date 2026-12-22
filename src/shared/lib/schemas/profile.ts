import { z } from 'zod';
import { ProfessionType } from '@prisma/client';

const USERNAME_RESERVED = new Set([
  'referenciales', 'sofia', 'notas', 'terms', 'privacy',
  'dashboard', 'api', 'auth', 'admin', 'login', 'logout',
  'settings', 'register', 'explorar', 'comunidad', 'feed',
  'perfil', 'about', 'blog', 'help', 'support', 'contact',
  'inmogrid', 'root', 'www', 'mail', 'email',
]);

// z.url() acepta esquemas como `javascript:`; estos campos terminan en un href.
const httpUrl = z.url({ protocol: /^https?$/, error: 'Debe ser una URL válida' }).max(500);

export const profileUpdateSchema = z.object({
  username: z
    .string()
    .min(3, 'El username debe tener al menos 3 caracteres')
    .max(30, 'El username no puede exceder 30 caracteres')
    .toLowerCase()
    .regex(
      /^[a-z0-9][a-z0-9_-]{1,28}[a-z0-9]$/,
      'Solo letras minúsculas, números, guiones y guiones bajos. No puede empezar ni terminar con guión.'
    )
    .refine((v) => !USERNAME_RESERVED.has(v), { message: 'Este username está reservado' })
    .optional(),
  fullName: z.string().min(1, 'El nombre es requerido').max(100).optional(),
  bio: z.string().max(500, 'La biografía no puede exceder 500 caracteres').nullable().optional(),
  tagline: z.string().max(100, 'El tagline no puede exceder 100 caracteres').nullable().optional(),
  // avatarUrl lo persiste el componente `AvatarUpload` después de subir la
  // imagen a Supabase Storage. Aceptamos null para permitir "sacar la foto".
  avatarUrl: httpUrl.nullable().optional(),
  profession: z.nativeEnum(ProfessionType).nullable().optional(),
  company: z.string().max(100).nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
  contactEmail: z.string().email('Debe ser un email válido').max(150).nullable().optional(),
  region: z.string().max(100).nullable().optional(),
  commune: z.string().max(100).nullable().optional(),
  address: z.string().max(200).nullable().optional(),
  website: httpUrl.nullable().optional(),
  linkedin: httpUrl.nullable().optional(),
  isPublicProfile: z.boolean().optional(),
  showContact: z.boolean().optional(),
  location: z.string().max(100).nullable().optional(),
  identityTags: z.array(z.string().max(50)).max(10, 'Máximo 10 tags').optional(),
});
