/**
 * Ordenador del gasto: periodo en que una persona natural firma contratos con un cargo, o por
 * delegación (dominio `ordenador` del backend, `/api/ordenadores-gasto`). El contrato guarda el
 * periodo, no la persona: así el cargo con el que firmó queda fijo.
 */
export interface OrdenadorGasto {
  id: number;
  terceroId: number;
  /** Nombre completo del tercero. */
  nombre: string;
  /** Número de documento del tercero. */
  cedula: string;
  /** "3 CÉDULA DE CIUDADANÍA". */
  tipoIdentificacion: string;
  cargo: string;
  esDelegado: boolean;
  /** Número y fecha de la resolución de delegación. */
  actoDelegacion: string | null;
  /** AAAA-MM-DD. */
  fechaDesde: string;
  /** AAAA-MM-DD, o null si el periodo sigue abierto. */
  fechaHasta: string | null;
  /** Activo y cubre la fecha de hoy (lo calcula el backend). */
  vigente: boolean;
  activo: boolean;
  /** "FRANCISCO JOSE PINO CORREA - Vicerrector de Investigaciones". */
  etiqueta: string;
  /** Falso si ya hay contratos con este periodo: persona, cargo y fecha desde quedan fijos. */
  datosEditables: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** `OrdenadorGastoDTOPeticion`. */
export interface OrdenadorGastoPeticion {
  terceroId: number;
  cargo: string;
  esDelegado: boolean;
  actoDelegacion: string | null;
  fechaDesde: string;
  fechaHasta: string | null;
}

export const CARGO_MAX = 120;
export const ACTO_DELEGACION_MAX = 200;

/** Situación del periodo para mostrar: vigente hoy, aún no empieza, ya cerró o inactivo. */
export type Situacion = 'vigente' | 'programado' | 'cerrado' | 'inactivo';

export const ETIQUETAS_SITUACION: Readonly<Record<Situacion, string>> = {
  vigente: 'Vigente',
  programado: 'Programado',
  cerrado: 'Cerrado',
  inactivo: 'Inactivo',
};

/** ¿El periodo está activo y cubre la fecha (AAAA-MM-DD)? Ambos extremos se incluyen, como en el backend. */
export function cubreFecha(o: Pick<OrdenadorGasto, 'activo' | 'fechaDesde' | 'fechaHasta'>, fecha: string): boolean {
  return o.activo && o.fechaDesde <= fecha && (o.fechaHasta === null || o.fechaHasta >= fecha);
}

export function situacion(o: OrdenadorGasto, hoy: string): Situacion {
  if (!o.activo) return 'inactivo';
  if (o.fechaDesde > hoy) return 'programado';
  if (o.fechaHasta !== null && o.fechaHasta < hoy) return 'cerrado';
  return 'vigente';
}

/** "2026-01-31" → "31/01/2026" (sin pasar por Date, para no correr el día por la zona horaria). */
export function formatearFecha(iso: string | null): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : '';
}

/** "01/01/2026 – 30/06/2026" o "Desde el 01/01/2026 (abierto)". */
export function textoPeriodo(o: Pick<OrdenadorGasto, 'fechaDesde' | 'fechaHasta'>): string {
  return o.fechaHasta === null
    ? `Desde el ${formatearFecha(o.fechaDesde)} (abierto)`
    : `${formatearFecha(o.fechaDesde)} – ${formatearFecha(o.fechaHasta)}`;
}
