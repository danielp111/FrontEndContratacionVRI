import { Pago, filasConAcumulado } from './pago';

const pago = (id: number, numero: number, valor: number): Pago => ({
  id,
  numero,
  valor,
  fecha: '2026-03-01',
  registradoPorId: 1,
  saldo: null,
  advertencias: [],
});

describe('pagos', () => {
  it('calcula el acumulado y el saldo después de cada pago, en orden de número', () => {
    const filas = filasConAcumulado([pago(2, 2, 100.1), pago(1, 1, 200.2)], 1000, 50);
    expect(filas.map((f) => [f.numero, f.acumulado, f.saldoDespues])).toEqual([
      [1, 200.2, 749.8],
      [2, 300.3, 649.7],
    ]);
  });

  it('sin valor final no hay saldo', () => {
    expect(filasConAcumulado([pago(1, 1, 10)], null, null)[0].saldoDespues).toBeNull();
  });});
