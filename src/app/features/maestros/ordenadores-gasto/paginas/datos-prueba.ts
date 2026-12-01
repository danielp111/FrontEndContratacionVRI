import { OrdenadorGasto } from '../modelos/ordenador-gasto';

/** Periodo de prueba; por defecto abierto, activo y sin contratos. */
export function periodo(id: number, cambios: Partial<OrdenadorGasto> = {}): OrdenadorGasto {
  const base: OrdenadorGasto = {
    id,
    terceroId: 100 + id,
    nombre: `PERSONA ${id}`,
    cedula: String(76000000 + id),
    tipoIdentificacion: '3 CÉDULA DE CIUDADANÍA',
    cargo: 'Vicerrector de Investigaciones',
    esDelegado: false,
    actoDelegacion: null,
    fechaDesde: '2026-01-01',
    fechaHasta: null,
    vigente: true,
    activo: true,
    etiqueta: '',
    datosEditables: true,
    creadoEn: null,
    actualizadoEn: null,
  };
  const resultado = { ...base, ...cambios };
  return { ...resultado, etiqueta: `${resultado.nombre} - ${resultado.cargo}` };
}

export const PINO = periodo(1, { nombre: 'FRANCISCO JOSE PINO CORREA' });
export const HURTADO = periodo(2, { nombre: 'DEIBAR RENE HURTADO HERRERA', cargo: 'Rector' });
/** Periodo de 2025 ya cerrado, por delegación. */
export const TOLEDO = periodo(3, {
  nombre: 'ALEJANDRO TOLEDO TOVAR',
  cargo: 'Vicerrector (E)',
  esDelegado: true,
  actoDelegacion: 'Resolución R-0123 del 15/01/2025',
  fechaDesde: '2025-01-15',
  fechaHasta: '2025-06-30',
  vigente: false,
});
export const INACTIVO = periodo(4, { nombre: 'ANA PRUEBA', cargo: 'Rectora', activo: false, vigente: false });
