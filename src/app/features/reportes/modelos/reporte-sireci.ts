/**
 * Reporte SIRECI, formulario 424 F5.2 "Gestión contractual", por periodo (año y mes). El backend
 * calcula y guarda la fila de cada contrato al generar; el Excel sale de lo guardado.
 */

/** `PeriodoSireciDTORespuesta`. */
export interface PeriodoSireci {
  anio: number;
  mes: number;
  /** Último día del mes (AAAA-MM-DD): el reporte muestra los contratos como estaban ese día. */
  fechaCorte: string;
  /** AAAA-MM-DDTHH:mm:ss. */
  fechaGeneracion: string;
  contratos: number;
  /** Solo al generar: avisos que no impidieron generar. */
  advertencias: string[] | null;
  /** Solo al consultar el periodo. */
  filas: FilaSireci[] | null;
}

/** `IdentificacionSireciDTORespuesta`: contratista, interventor o supervisor. */
export interface IdentificacionSireci {
  /** "3 CÉDULA DE CIUDADANÍA", o "5 NO SE TIENE ESTE TIPO DE SEGUIMIENTO…" sin interventor o supervisor. */
  tipoIdentificacion: string | null;
  cedulaRut: string | null;
  nit: string | null;
  dv: string | null;
  /** "2 DV 1". */
  dvTexto: string | null;
  cedulaExtranjeria: string | null;
  nombre: string | null;
}

/** `FilaSireciDTORespuesta`: una fila del F5.2 (columnas A a AU) tal como quedó en el periodo. */
export interface FilaSireci {
  contratoId: number;
  posicion: number;
  /** "6.1-17.13/023", o "AN25-6.1-17.13/023" si el contrato es de un año anterior. */
  numeroContrato: string;
  fechaSuscripcion: string | null;
  ordenadorNombre: string | null;
  ordenadorCedula: string | null;
  ordenadorCargo: string | null;
  vecesReportado: number;
  /** "45 CUARENTA Y CINCO VECES". */
  vecesReportadoTexto: string;
  claseContrato: string | null;
  otraClase: string | null;
  objeto: string | null;
  valorInicial: number | null;
  recursosDeConvenio: boolean | null;
  recursosDeConvenioTexto: string | null;
  entidadNit: string | null;
  entidadDv: string | null;
  entidadDvTexto: string | null;
  contratistaNaturaleza: string | null;
  contratista: IdentificacionSireci;
  tipoSeguimiento: string | null;
  interventor: IdentificacionSireci;
  supervisor: IdentificacionSireci;
  plazoDias: number | null;
  tipoAnticipo: string | null;
  valorAnticipo: number | null;
  tipoAdicion: string | null;
  adicionesValor: number | null;
  adicionesDias: number | null;
  fechaInicio: string | null;
  /** Fecha de terminación pactada (columna AO). */
  fechaTerminacion: string | null;
  fechaLiquidacion: string | null;
  avanceFisicoProgramado: number | null;
  avanceFisicoReal: number | null;
  avancePresupuestalProgramado: number | null;
  avancePresupuestalReal: number | null;
  observaciones: string | null;
}

export const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

/** "noviembre de 2026". */
export function textoPeriodo(anio: number, mes: number): string {
  return `${MESES[mes - 1]} de ${anio}`;
}

/** "Noviembre de 2026". */
export function tituloPeriodo(anio: number, mes: number): string {
  const texto = textoPeriodo(anio, mes);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Número que ordena los periodos: 2026 × 12 + 11. */
export function clavePeriodo(anio: number, mes: number): number {
  return anio * 12 + (mes - 1);
}

/** "SIRECI-F5.2-2026-11.xlsx", el mismo nombre que da el backend. */
export function nombreExcel(anio: number, mes: number): string {
  return `SIRECI-F5.2-${anio}-${String(mes).padStart(2, '0')}.xlsx`;
}

/** Identificación del contratista, interventor o supervisor en una línea: "CC 1061… (DV 3)". */
export function documentoSireci(i: IdentificacionSireci): string {
  const numero = i.nit ?? i.cedulaRut ?? i.cedulaExtranjeria;
  if (!numero) {
    return '';
  }
  return i.dv !== null ? `${numero}-${i.dv}` : numero;
}
