/** Formato de monto en CLP (es-CL). Sin dependencias: se importa también desde componentes con SSR. */
export function montoCLP(n: number): string {
  return `$${Math.round(n).toLocaleString('es-CL')}`;
}
