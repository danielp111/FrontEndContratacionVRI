import { calcularDv, calcularEdad, documentoConDv, hoyIso, separarBusqueda } from './tercero';

describe('modelo de terceros', () => {
  it('calcula el DV del NIT igual que el backend (módulo 11 de la DIAN)', () => {
    expect(calcularDv('891500319')).toBe(2); // Universidad del Cauca
    expect(calcularDv('900123456')).toBe(8);
    expect(calcularDv(' 805072141 ')).toBe(9);
    expect(calcularDv('900.123.456')).toBeNull();
    expect(calcularDv('1234567890123456')).toBeNull();
    expect(calcularDv('')).toBeNull();
  });

  it('calcula la edad cumplida', () => {
    const hoy = new Date(2026, 11, 1);
    expect(calcularEdad('1990-12-01', hoy)).toBe(36);
    expect(calcularEdad('1990-12-02', hoy)).toBe(35);
    expect(calcularEdad(null, hoy)).toBeNull();
    expect(hoyIso(hoy)).toBe('2026-12-01');
  });

  it('busca por documento si empieza por un dígito y por nombre si no', () => {
    expect(separarBusqueda(' 1061 ')).toEqual({ documento: '1061' });
    expect(separarBusqueda('9001a')).toEqual({ documento: '9001A' });
    expect(separarBusqueda('Ana María')).toEqual({ nombre: 'Ana María' });
    expect(separarBusqueda('  ')).toEqual({});
    expect(documentoConDv('891500319', '2')).toBe('891500319-2');
    expect(documentoConDv('1061', null)).toBe('1061');
  });
});
