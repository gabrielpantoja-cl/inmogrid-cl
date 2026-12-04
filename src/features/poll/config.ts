/**
 * Encuesta de continuidad del sitio. Compartido entre cliente y servidor:
 * no poner secretos aquí (la sal del hash de IP vive en POLL_IP_SALT).
 */
export const POLL_SLUG = 'continuidad-2027';

/** Vence el dominio inmogrid.cl (NIC Chile). */
export const SHUTDOWN_DATE = new Date('2027-04-09T23:59:59-03:00');

/** Cierre de la votación: dos semanas antes del vencimiento, para decidir con tiempo. */
export const POLL_CLOSES_AT = new Date('2027-03-25T23:59:59-03:00');

/** Evento global para abrir el modal de la encuesta desde cualquier parte (p.ej. el banner). */
export const OPEN_POLL_EVENT = 'inmogrid:open-poll';

export const COMMENT_MAX = 1000;
export const CONTACT_MAX = 200;

export type PollChoice = 'yes' | 'no';

export interface PollResults {
  yes: number;
  no: number;
  total: number;
  verified: { yes: number; no: number };
  closesAt: string;
  isClosed: boolean;
  myVote: PollChoice | null;
  myCommentSent: boolean;
}

export function isPollClosed(now: number = Date.now()): boolean {
  return now > POLL_CLOSES_AT.getTime();
}

export function openPoll(): void {
  window.dispatchEvent(new CustomEvent(OPEN_POLL_EVENT));
}
