/**
 * Utilidades estadísticas robustas para el motor de tasación.
 * Sin dependencias: todo se calcula en memoria sobre unas pocas centenas de
 * comparables, así que la simplicidad gana a la eficiencia.
 */

export function mediana(valores: number[]): number {
  if (valores.length === 0) return NaN;
  const s = [...valores].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Desviación absoluta mediana (sin escalar). */
export function mad(valores: number[]): number {
  if (valores.length === 0) return NaN;
  const m = mediana(valores);
  return mediana(valores.map((v) => Math.abs(v - m)));
}

/**
 * Cuantil ponderado (interpolado). `p` en [0, 1].
 * Cada observación ocupa un tramo proporcional a su peso; el cuantil se toma
 * en el punto medio de cada tramo, de modo que con pesos iguales coincide con
 * el percentil interpolado clásico.
 */
export function cuantilPonderado(valores: number[], pesos: number[], p: number): number {
  const pares = valores
    .map((v, i) => ({ v, w: pesos[i] }))
    .filter((x) => Number.isFinite(x.v) && x.w > 0)
    .sort((a, b) => a.v - b.v);
  if (pares.length === 0) return NaN;
  if (pares.length === 1) return pares[0].v;

  const total = pares.reduce((acc, x) => acc + x.w, 0);
  // Posición central acumulada normalizada de cada observación
  let acum = 0;
  const pos = pares.map((x) => {
    const centro = (acum + x.w / 2) / total;
    acum += x.w;
    return centro;
  });
  const first = pos[0];
  const last = pos[pos.length - 1];
  // Reescala para que el primer centro sea 0 y el último 1
  const t = first + p * (last - first);
  if (t <= pos[0]) return pares[0].v;
  for (let i = 1; i < pares.length; i++) {
    if (t <= pos[i]) {
      const f = (t - pos[i - 1]) / (pos[i] - pos[i - 1]);
      return pares[i - 1].v + f * (pares[i].v - pares[i - 1].v);
    }
  }
  return pares[pares.length - 1].v;
}

/** Número efectivo de observaciones (Kish): (Σw)² / Σw². */
export function nEfectivo(pesos: number[]): number {
  const s = pesos.reduce((a, b) => a + b, 0);
  const s2 = pesos.reduce((a, b) => a + b * b, 0);
  return s2 > 0 ? (s * s) / s2 : 0;
}

/**
 * Mínimos cuadrados ponderados: resuelve β en y ≈ Xβ con pesos w.
 * `X` incluye la columna de unos si se quiere intercepto.
 * Devuelve null si el sistema es singular o mal condicionado.
 */
export function minimosCuadradosPonderados(
  X: number[][],
  y: number[],
  w: number[]
): number[] | null {
  const n = X.length;
  if (n === 0) return null;
  const k = X[0].length;
  if (n <= k) return null;

  // Ecuaciones normales: (XᵀWX) β = XᵀWy
  const A: number[][] = Array.from({ length: k }, () => new Array(k).fill(0));
  const b: number[] = new Array(k).fill(0);
  for (let i = 0; i < n; i++) {
    const wi = w[i];
    if (!(wi > 0)) continue;
    for (let r = 0; r < k; r++) {
      b[r] += wi * X[i][r] * y[i];
      for (let c = 0; c < k; c++) A[r][c] += wi * X[i][r] * X[i][c];
    }
  }

  // Eliminación gaussiana con pivoteo parcial
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < k; col++) {
    let piv = col;
    for (let r = col + 1; r < k; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[piv][col])) piv = r;
    }
    if (Math.abs(M[piv][col]) < 1e-10) return null;
    [M[col], M[piv]] = [M[piv], M[col]];
    for (let r = 0; r < k; r++) {
      if (r === col) continue;
      const f = M[r][col] / M[col][col];
      for (let c = col; c <= k; c++) M[r][c] -= f * M[col][c];
    }
  }
  const beta = M.map((row, i) => row[k] / row[i]);
  return beta.every(Number.isFinite) ? beta : null;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}
