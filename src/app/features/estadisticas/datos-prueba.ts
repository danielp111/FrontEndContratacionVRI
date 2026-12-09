import {
  ConteoPorEstado,
  ConteoPorFecha,
  ConteoPorFuente,
  ConteoPorProyecto,
  ContratoPorFecha,
} from './modelos/estadistica';

/** Respuestas de ejemplo de `/api/estadisticas/contratos` para las pruebas. */

export function porFuente(cambios: Partial<ConteoPorFuente> = {}): ConteoPorFuente {
  return {
    anio: 2026,
    totalContratos: 10,
    sinFuente: 2,
    fuentes: [
      { id: 1, nombre: 'Funcionamiento', cantidad: 0 },
      { id: 2, nombre: 'Inversión', cantidad: 8 },
    ],
    ...cambios,
  };
}

export function porProyecto(
  cantidadProyectos = 2,
  cambios: Partial<ConteoPorProyecto> = {},
): ConteoPorProyecto {
  return {
    anio: 2026,
    totalContratos: 10,
    sinProyecto: 1,
    proyectos: Array.from({ length: cantidadProyectos }, (_, i) => ({
      id: 5000 + i,
      nombre: `Proyecto ${i + 1}`,
      cantidad: cantidadProyectos - i,
    })),
    ...cambios,
  };
}

export function porEstado(cambios: Partial<ConteoPorEstado> = {}): ConteoPorEstado {
  return {
    suscripcionDesde: '2026-01-01',
    suscripcionHasta: '2026-12-31',
    total: 7,
    estados: [
      { estado: 'EN_TRAMITE', cantidad: 0 },
      { estado: 'SUSCRITO', cantidad: 2 },
      { estado: 'EN_EJECUCION', cantidad: 4 },
      { estado: 'SUSPENDIDO', cantidad: 0 },
      { estado: 'TERMINADO', cantidad: 1 },
      { estado: 'LIQUIDADO', cantidad: 0 },
    ],
    ...cambios,
  };
}

export function contratoPorFecha(
  id: number,
  cambios: Partial<ContratoPorFecha> = {},
): ContratoPorFecha {
  return {
    id,
    numero: `6.1-17.13/${String(id).padStart(3, '0')}`,
    anio: 2026,
    estado: 'EN_EJECUCION',
    objeto: 'Prestar servicios profesionales de apoyo al proyecto 5019',
    contratista: 'Ana María Gómez López',
    fecha: '2026-12-15',
    ...cambios,
  };
}

export function porFecha(
  contratos: ContratoPorFecha[],
  desde = '2026-12-01',
  hasta = '2026-12-31',
): ConteoPorFecha {
  return { desde, hasta, cantidad: contratos.length, contratos };
}
