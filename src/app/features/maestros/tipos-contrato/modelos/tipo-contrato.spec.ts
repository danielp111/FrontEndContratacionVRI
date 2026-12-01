import { aniosRecientes, compararCodigosSerie, esCodigoDeConvenio } from './tipo-contrato';

describe('modelo de tipos de contrato', () => {
  it('ordena los códigos TRD por sus números, no como texto', () => {
    const codigos = ['6.1-18.1', '6.1-17.13', '6.1-17.3', '6.1-17.4', '6.1-17.17'];
    expect([...codigos].sort(compararCodigosSerie)).toEqual(['6.1-17.3', '6.1-17.4', '6.1-17.13', '6.1-17.17', '6.1-18.1']);
  });

  it('reconoce las series de convenio (6.1-18.x)', () => {
    expect(esCodigoDeConvenio('6.1-18.2')).toBe(true);
    expect(esCodigoDeConvenio(' 6.1-18.1 ')).toBe(true);
    expect(esCodigoDeConvenio('6.1-17.13')).toBe(false);
    expect(esCodigoDeConvenio('6.1-180')).toBe(false);
  });

  it('ofrece el año actual y los cuatro anteriores', () => {
    expect(aniosRecientes(2026)).toEqual([2026, 2025, 2024, 2023, 2022]);
  });
});
