import { etiquetaProyecto, limpiarBpin, separarBusquedaProyecto } from './proyecto';

describe('modelo de proyectos', () => {
  it('quita los espacios del BPIN como el backend', () => {
    expect(limpiarBpin(' 2023 0001  0012 ')).toBe('202300010012');
    expect(limpiarBpin('   ')).toBe('');
  });

  it('arma la etiqueta del selector del contrato', () => {
    expect(etiquetaProyecto(5019, 'Agua potable')).toBe('5019 - Agua potable');
  });

  it('busca por código si son solo dígitos y por nombre si no', () => {
    expect(separarBusquedaProyecto(' 50 ')).toEqual({ id: '50' });
    expect(separarBusquedaProyecto('agua 2026')).toEqual({ nombre: 'agua 2026' });
    expect(separarBusquedaProyecto('12345678901')).toEqual({ nombre: '12345678901' });
    expect(separarBusquedaProyecto('')).toEqual({});
  });
});
