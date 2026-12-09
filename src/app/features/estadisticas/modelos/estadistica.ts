import type { EstadoContrato } from '@features/contratos/modelos/contrato';

/**
 * Respuestas de `/api/estadisticas/contratos` (dominio `estadisticas` del backend). No cuentan los
 * anulados; las ven los tres roles y traen las cifras de todos los contratos.
 */

/** Cantidad de contratos de una fuente de financiación o de un proyecto. */
export interface Conteo {
  /** Id del ítem de catálogo o código del proyecto. */
  id: number;
  nombre: string;
  cantidad: number;
}

export interface ConteoPorFuente {
  /** Vigencia filtrada, o null si son todos los años. */
  anio: number | null;
  totalContratos: number;
  sinFuente: number;
  /** Todas las fuentes del catálogo, también con 0, en el orden del catálogo. */
  fuentes: Conteo[];
}

export interface ConteoPorProyecto {
  anio: number | null;
  totalContratos: number;
  sinProyecto: number;
  /** Solo los proyectos con contratos, de más a menos. */
  proyectos: Conteo[];
}

export interface ConteoPorEstado {
  suscripcionDesde: string;
  suscripcionHasta: string;
  total: number;
  /** Los seis estados (sin ANULADO) en el orden del ciclo de vida, también con 0. */
  estados: { estado: EstadoContrato; cantidad: number }[];
}

/** Contrato con una fecha de terminación dentro del rango consultado. */
export interface ContratoPorFecha {
  id: number;
  numero: string;
  anio: number;
  estado: EstadoContrato;
  objeto: string;
  contratista: string | null;
  /** La fecha contada (AAAA-MM-DD). */
  fecha: string;
}

export interface ConteoPorFecha {
  desde: string;
  hasta: string;
  cantidad: number;
  /** Ordenados por la fecha. */
  contratos: ContratoPorFecha[];
}

/** Qué fecha de terminación se consulta: la pactada (acta de inicio y prórrogas) o la real. */
export type TipoTerminacion = 'pactada' | 'real';

/** Primer y último día del mes "AAAA-MM". */
export function rangoDelMes(mes: string): { desde: string; hasta: string } {
  const [anio, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(anio, m, 0)).getUTCDate();
  return { desde: `${mes}-01`, hasta: `${mes}-${String(ultimo).padStart(2, '0')}` };
}

/** "2026-12" → "diciembre de 2026". */
export function textoMes(mes: string): string {
  const [anio, m] = mes.split('-').map(Number);
  const nombre = new Date(Date.UTC(anio, m - 1, 1)).toLocaleDateString('es-CO', {
    month: 'long',
    timeZone: 'UTC',
  });
  return `${nombre} de ${anio}`;
}

/** Porcentaje entero de la parte sobre el total (0 si el total es 0). */
export function porcentaje(parte: number, total: number): number {
  return total > 0 ? Math.round((parte * 100) / total) : 0;
}
