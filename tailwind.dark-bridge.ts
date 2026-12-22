import colors from 'tailwindcss/colors';

/**
 * Puente de modo oscuro para las clases de paleta fija (`text-gray-700`,
 * `bg-red-50`...). Ver docs/adr/ADR-011-dark-mode.md.
 *
 * Cada tono pasa a ser `rgb(var(--<rol>-<familia>-<tono>, <valor claro>))`:
 * sin la variable definida se usa el valor original de Tailwind, así que el
 * modo claro no cambia. Las variables solo existen bajo `.dark` y en pantalla
 * (nunca al imprimir).
 *
 * El rol separa texto, fondo y borde porque un mismo tono cumple funciones
 * distintas: `text-red-600` debe aclararse, `bg-red-600` con texto blanco no.
 *
 * `neutral` queda fuera a propósito: se usa en superficies que siempre son
 * oscuras (login, encuesta, banner de cookies).
 */
type Shades = Record<string, string>;
type Role = 'text' | 'bg' | 'border';

const palette = colors as unknown as Record<string, Shades>;

const CARD = [36, 32, 25];

const GRAY_BG: Shades = {
  50: '42 37 28', 100: '50 44 33', 200: '64 56 42', 300: '85 75 56', 400: '120 109 87',
  800: '92 82 64', 900: '74 66 50',
};
const GRAY_BORDER: Shades = { 100: '52 46 35', 200: '66 58 44', 300: '122 111 88', 400: '143 132 108' };
const GRAY_TEXT: Shades = {
  300: '100 90 70', 400: '156 145 122', 500: '179 169 149', 600: '196 186 166',
  700: '214 204 186', 800: '226 217 200', 900: '237 230 216',
};

const STATUS = [
  'red', 'orange', 'amber', 'yellow', 'green', 'emerald', 'teal',
  'blue', 'indigo', 'purple', 'pink', 'rose',
];

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Mezcla `amount` del tono 500 sobre la tarjeta oscura. */
const tint = (family: string, amount: number) =>
  hexToRgb(palette[family][500])
    .map((c, i) => Math.round(CARD[i] + (c - CARD[i]) * amount))
    .join(' ');
const shade = (family: string, tone: number) => hexToRgb(palette[family][tone]).join(' ');

function darkShades(role: Role, family: string): Shades {
  if (family === 'gray' || family === 'slate') {
    return { text: GRAY_TEXT, bg: GRAY_BG, border: GRAY_BORDER }[role];
  }
  if (role === 'bg') {
    return { 50: tint(family, 0.1), 100: tint(family, 0.18), 200: tint(family, 0.28) };
  }
  if (role === 'border') {
    return { 100: tint(family, 0.25), 200: tint(family, 0.35), 300: tint(family, 0.5) };
  }
  return {
    500: shade(family, 400), 600: shade(family, 400), 700: shade(family, 300),
    800: shade(family, 300), 900: shade(family, 200),
  };
}

const FAMILIES = ['gray', 'slate', ...STATUS];

/** Paletas para `theme.extend.textColor`, `backgroundColor`, `borderColor`, etc. */
export function bridge(role: Role): Record<string, Shades> {
  return Object.fromEntries(
    FAMILIES.map((family) => {
      const dark = darkShades(role, family);
      const shades = Object.entries(palette[family]).map(([tone, hex]) => [
        tone,
        tone in dark
          ? `rgb(var(--${role}-${family}-${tone}, ${hexToRgb(hex).join(' ')}) / <alpha-value>)`
          : hex,
      ]);
      return [family, Object.fromEntries(shades)];
    }),
  );
}

/** Variables que se definen bajo `.dark`. */
export function bridgeVars(): Shades {
  const vars: Shades = {};
  for (const role of ['text', 'bg', 'border'] as const) {
    for (const family of FAMILIES) {
      for (const [tone, value] of Object.entries(darkShades(role, family))) {
        vars[`--${role}-${family}-${tone}`] = value;
      }
    }
  }
  return vars;
}
