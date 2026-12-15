import {
  cuantilPonderado,
  mad,
  mediana,
  minimosCuadradosPonderados,
  nEfectivo,
} from './estadistica';

describe('estadistica', () => {
  it('mediana y MAD', () => {
    expect(mediana([3, 1, 2])).toBe(2);
    expect(mediana([4, 1, 2, 3])).toBe(2.5);
    expect(mad([1, 2, 3, 4, 100])).toBe(1);
  });

  it('cuantil ponderado con pesos iguales coincide con el percentil clásico', () => {
    const v = [10, 20, 30, 40, 50];
    const w = [1, 1, 1, 1, 1];
    expect(cuantilPonderado(v, w, 0.5)).toBeCloseTo(30);
    expect(cuantilPonderado(v, w, 0.25)).toBeCloseTo(20);
    expect(cuantilPonderado(v, w, 0.75)).toBeCloseTo(40);
  });

  it('el cuantil ponderado se mueve hacia las observaciones de más peso', () => {
    const v = [10, 20, 30, 40, 50];
    expect(cuantilPonderado(v, [1, 1, 1, 1, 20], 0.5)).toBeGreaterThan(40);
    expect(cuantilPonderado(v, [20, 1, 1, 1, 1], 0.5)).toBeLessThan(20);
  });

  it('número efectivo', () => {
    expect(nEfectivo([1, 1, 1, 1])).toBeCloseTo(4);
    expect(nEfectivo([1, 0, 0, 0])).toBeCloseTo(1);
  });

  it('mínimos cuadrados ponderados recupera los coeficientes', () => {
    const X: number[][] = [];
    const y: number[] = [];
    for (let i = 0; i < 20; i++) {
      const a = i / 3;
      const b = (i * 7) % 5;
      X.push([1, a, b]);
      y.push(2 + 0.5 * a - 1.5 * b);
    }
    const beta = minimosCuadradosPonderados(X, y, X.map(() => 1));
    expect(beta).not.toBeNull();
    expect(beta![0]).toBeCloseTo(2);
    expect(beta![1]).toBeCloseTo(0.5);
    expect(beta![2]).toBeCloseTo(-1.5);
  });

  it('mínimos cuadrados devuelve null con un sistema singular', () => {
    const X = [
      [1, 2],
      [1, 2],
      [1, 2],
    ];
    expect(minimosCuadradosPonderados(X, [1, 1, 1], [1, 1, 1])).toBeNull();
  });
});
