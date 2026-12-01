import { HURTADO, INACTIVO, TOLEDO } from '../paginas/datos-prueba';
import { cubreFecha, formatearFecha, situacion, textoPeriodo } from './ordenador-gasto';

describe('modelo de ordenadores del gasto', () => {
  it('un periodo cubre sus dos extremos, solo si está activo', () => {
    expect(cubreFecha(TOLEDO, '2025-01-15')).toBe(true);
    expect(cubreFecha(TOLEDO, '2025-06-30')).toBe(true);
    expect(cubreFecha(TOLEDO, '2025-07-01')).toBe(false);
    expect(cubreFecha(TOLEDO, '2025-01-14')).toBe(false);
    expect(cubreFecha(HURTADO, '2099-12-31')).toBe(true);
    expect(cubreFecha(INACTIVO, '2026-03-01')).toBe(false);
  });

  it('calcula la situación respecto a hoy', () => {
    expect(situacion(HURTADO, '2026-12-01')).toBe('vigente');
    expect(situacion(HURTADO, '2025-12-31')).toBe('programado');
    expect(situacion(TOLEDO, '2026-12-01')).toBe('cerrado');
    expect(situacion(INACTIVO, '2026-12-01')).toBe('inactivo');
  });

  it('muestra fechas dd/mm/aaaa y el periodo abierto o cerrado', () => {
    expect(formatearFecha('2026-01-31')).toBe('31/01/2026');
    expect(formatearFecha(null)).toBe('');
    expect(textoPeriodo(HURTADO)).toBe('Desde el 01/01/2026 (abierto)');
    expect(textoPeriodo(TOLEDO)).toBe('15/01/2025 – 30/06/2025');
  });
});
