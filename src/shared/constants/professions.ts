/**
 * Etiquetas legibles del enum `ProfessionType` (prisma/schema.prisma).
 * Única fuente de verdad: el formulario de perfil y todas las vistas que
 * muestran la profesión deben usar esto, nunca el código crudo del enum.
 */
export const PROFESSION_LABELS = {
  TASADOR_PERITO: 'Tasador / Perito',
  PERITO_JUDICIAL: 'Perito Judicial',
  CORREDOR_PROPIEDADES: 'Corredor de Propiedades',
  ADMINISTRADOR_PROP: 'Administrador de Propiedades',
  ABOGADO_INMOBILIARIO: 'Abogado Inmobiliario',
  ARQUITECTO: 'Arquitecto',
  INGENIERO_CIVIL: 'Ingeniero Civil',
  ACADEMICO: 'Académico',
  FUNCIONARIO_PUBLICO: 'Funcionario Público',
  INVERSIONISTA: 'Inversionista',
  PROPIETARIO: 'Propietario',
  OTRO: 'Otro',
} as const;

export type ProfessionCode = keyof typeof PROFESSION_LABELS;

/** "TASADOR_PERITO" → "Tasador / Perito". Códigos desconocidos se humanizan. */
export function professionLabel(code: string | null | undefined): string | null {
  if (!code) return null;
  if (code in PROFESSION_LABELS) return PROFESSION_LABELS[code as ProfessionCode];
  const words = code.toLowerCase().split('_').join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
