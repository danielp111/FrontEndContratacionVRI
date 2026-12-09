/**
 * Suspensión del contrato (dominio `suspension` del backend, `/api/contratos/{id}/suspensiones`).
 * Mientras una suspensión cubre la fecha de hoy, el contrato está SUSPENDIDO y no admite cambios,
 * salvo las adiciones (otrosíes), las propias suspensiones y las observaciones.
 */

import { formatearFecha } from '@shared/utilidades/formato';

import type { Contrato, EstadoContrato } from './contrato';

/** `SuspensionDTORespuesta`. Fechas AAAA-MM-DD, ambas incluidas en el periodo. */
export interface Suspension {
  id: number;
  contratoId: number;
  fechaInicio: string;
  fechaFin: string;
  /** Duración en días, ambas fechas incluidas. */
  dias: number;
  motivo: string | null;
  /** Estado del contrato al empezar la suspensión; null mientras no ha empezado. */
  estadoAnterior: EstadoContrato | null;
  /** La fecha de hoy cae en el periodo. */
  vigente: boolean;
  /** AAAA-MM-DDTHH:mm:ss. */
  registradaEn: string | null;
  /** Id del usuario que la registró. */
  registradaPor: number | null;
}

/** `SuspensionDTOPeticion`. */
export interface SuspensionPeticion {
  fechaInicio: string;
  fechaFin: string;
  motivo: string | null;
}

export const LIMITES_SUSPENSION = { motivo: 390 } as const;

type FechasContrato = Pick<Contrato, 'estado' | 'fechaInicio' | 'fechaTerminacion' | 'fechaActaFinal'>;

/** La fecha (AAAA-MM-DD) ya llegó: es hoy o anterior. Cada estado del contrato empieza el día de su fecha. */
function llego(fecha: string | null, hoy: string): boolean {
  return !!fecha && fecha <= hoy;
}

/**
 * Por qué el contrato no admite suspensiones hoy, o null si las admite. Como en el backend
 * (`estadoSegunFechas`): el inicio ya llegó y ni la terminación ni el acta final han llegado; una
 * terminación o un acta futuras no lo impiden. Un contrato ya suspendido lo cumple.
 */
export function motivoSinSuspensiones(c: FechasContrato, hoy: string): string | null {
  if (c.estado === 'ANULADO') {
    return 'El contrato está anulado.';
  }
  if (!c.fechaInicio) {
    return 'Se puede suspender desde la fecha de inicio del contrato.';
  }
  if (!llego(c.fechaInicio, hoy)) {
    return `La ejecución empieza el ${formatearFecha(c.fechaInicio)}: desde ese día se puede suspender.`;
  }
  if (llego(c.fechaActaFinal, hoy)) {
    return 'El contrato ya tiene acta final: no se suspende.';
  }
  if (llego(c.fechaTerminacion, hoy)) {
    return `El contrato terminó el ${formatearFecha(c.fechaTerminacion)}: ya no se suspende.`;
  }
  return null;
}

/** El contrato admite suspensiones hoy (ver `motivoSinSuspensiones`). */
export function admiteSuspensiones(c: FechasContrato, hoy: string): boolean {
  return motivoSinSuspensiones(c, hoy) === null;
}

/** Día anterior a una fecha AAAA-MM-DD (en UTC, para no correr el día por la zona horaria). */
export function diaAnterior(iso: string): string {
  const fecha = new Date(`${iso}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() - 1);
  return fecha.toISOString().slice(0, 10);
}

/** Días entre dos fechas AAAA-MM-DD, ambas incluidas; null si falta alguna o el fin es anterior. */
export function diasSuspension(inicio: string | null, fin: string | null): number | null {
  if (!inicio || !fin || fin < inicio) {
    return null;
  }
  const dia = 24 * 60 * 60 * 1000;
  return Math.round((Date.parse(fin) - Date.parse(inicio)) / dia) + 1;
}
