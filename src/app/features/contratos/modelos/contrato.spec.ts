import { CLASES } from '../datos-prueba';
import { LIMITES_CONTRATO, OBJETO_MAXIMO_SIRECI, clasesDeLaSerie, seReportaEnF54 } from './contrato';

describe('reglas del contrato para el SIRECI', () => {
  const codigos = (serie: string) => clasesDeLaSerie(serie, CLASES).map((c) => `${c.ambito} ${c.codigoSireci}`);

  it('cada serie ofrece las clases de su ámbito, como valida el backend', () => {
    expect(codigos('6.1-17.13')).toEqual(['CONTRATO 23', 'CONTRATO 30']);
    expect(codigos('6.1-18.1')).toEqual(['CONVENIO 1', 'CONVENIO 2']);
    // El contrato interadministrativo va al F5.4 solo con la clase de convenio 1.
    expect(codigos('6.1-17.17')).toEqual(['CONVENIO 1']);
  });

  it('van al F5.4 las series de convenio y la interadministrativa', () => {
    expect(seReportaEnF54('6.1-18.3')).toBe(true);
    expect(seReportaEnF54('6.1-17.17')).toBe(true);
    expect(seReportaEnF54('6.1-17.13')).toBe(false);
  });

  it('el objeto admite 1000 caracteres; el SIRECI, 390', () => {
    expect(LIMITES_CONTRATO.objeto).toBe(1000);
    expect(OBJETO_MAXIMO_SIRECI).toBe(390);
  });
});
