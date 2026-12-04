import { z } from 'zod';
import { COMMENT_MAX, CONTACT_MAX } from '../config';

export const VoteInputSchema = z.object({
  choice: z.enum(['yes', 'no']),
  /** Honeypot: campo oculto que solo llenan bots. */
  website: z.string().optional(),
});

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

export const CommentInputSchema = z
  .object({
    comment: optionalText(COMMENT_MAX),
    contact: optionalText(CONTACT_MAX),
    website: z.string().optional(),
  })
  .refine((v) => v.comment !== null || v.contact !== null, {
    message: 'Escribe un comentario o un contacto',
  });
