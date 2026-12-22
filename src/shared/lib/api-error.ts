import { NextResponse } from 'next/server';

/** Error cuyo mensaje es seguro de mostrar al usuario final (responde 400). */
export class UserInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UserInputError';
  }
}

/**
 * Respuesta de error para route handlers. Solo expone el mensaje de un
 * `UserInputError`; cualquier otro error (Prisma, red) responde `fallback`
 * para no filtrar detalles internos.
 */
export function errorResponse(error: unknown, fallback: string): NextResponse {
  if (error instanceof UserInputError) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ error: fallback }, { status: 500 });
}
