/**
 * Reporte SIRECI "Gestión contractual" por periodo (año y mes), con dos formularios: 424 F5.2
 * (contratos) y 426 F5.4 (convenios y contratos interadministrativos). El ámbito de la clase del
 * contrato decide el formulario. El backend calcula y guarda la fila de cada contrato al generar; el
 * Excel sale de lo guardado.
 */

import type { EstadoContrato } from '@features/contratos/modelos/contrato';

/** `FormularioSireci` del backend. */
export type FormularioSireci = 'F5_2' | 'F5_4';

export const FORMULARIOS_SIRECI: readonly FormularioSireci[] = ['F5_2', 'F5_4'];

/** "F5.2" / "F5.4", como en los nombres de archivo y en el SIRECI. */
export function nombreFormulario(formulario: FormularioSireci): string {
  return formulario === 'F5_4' ? 'F5.4' : 'F5.2';
}

/** Lee el formulario de la URL (`?formulario=F5_4`); cualquier otro valor es el F5.2. */
export function aFormularioSireci(valor: string | null | undefined): FormularioSireci {
  return valor === 'F5_4' ? 'F5_4' : 'F5_2';
}

/** `PeriodoSireciDTORespuesta`. */
export interface PeriodoSireci {
  anio: number;
  mes: number;
  /** Último día del mes (AAAA-MM-DD): el reporte muestra los contratos como estaban ese día. */
  fechaCorte: string;
  /** AAAA-MM-DDTHH:mm:ss. */
  fechaGeneracion: string;
  /** Filas del F5.2. */
  contratos: number;
  /** Filas del F5.4 (convenios y contratos interadministrativos). */
  convenios: number;
  /** Solo al consultar: el formulario de las `filas`. */
  formulario: FormularioSireci | null;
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

/**
 * `FilaSireciDTORespuesta`: una fila del F5.2 o del F5.4 tal como quedó en el periodo. Los dos
 * formularios comparten la fila; las columnas propias del F5.4 van al final y son nulas en el F5.2.
 */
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
  /** F5.4: valor inicial + adiciones en valor. */
  valorTotal: number | null;
  /** F5.4: la entidad con la que se suscribe el convenio (el contratista); su NIT va en `entidadNit`. */
  entidadNombre: string | null;
  /** F5.4: "1 PÓLIZA", o "6 NO CONSTITUYÓ GARANTÍAS" sin pólizas. */
  garantiaTipo: string | null;
  /** F5.4: "2 CUMPLIMIENTO", o "99999998 NO SE DILIGENCIA…". */
  garantiaRiesgos: string | null;
}

/** Un contrato de la vista previa (`VistaPreviaSireciDTORespuesta.Contrato`). */
export interface ContratoVistaPrevia {
  contratoId: number;
  /** Si entra, como se reportaría ("AN25-6.1-17.13/023", o el número heredado); si no, el del sistema. */
  numero: string;
  anio: number;
  estado: EstadoContrato;
  contratista: string | null;
  /** Solo si entra. */
  formulario: FormularioSireci | null;
  /** Por qué entra o por qué no: "Suscrito en el mes: se reporta por primera vez". */
  motivo: string;
}

/**
 * `VistaPreviaSireciDTORespuesta`: qué contratos entrarían en el periodo con los datos de hoy y
 * cuáles no. No genera nada. `noEntran` trae los contratos de la vigencia del periodo y los de
 * vigencias anteriores liquidados ese año.
 */
export interface VistaPreviaSireci {
  anio: number;
  mes: number;
  fechaCorte: string;
  /** Cuántos irían al F5.2. */
  contratos: number;
  /** Cuántos irían al F5.4. */
  convenios: number;
  entran: ContratoVistaPrevia[];
  noEntran: ContratoVistaPrevia[];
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

/** "SIRECI-F5.2-2026-11.xlsx" o "SIRECI-F5.4-2026-11.xlsx", el mismo nombre que da el backend. */
export function nombreExcel(anio: number, mes: number, formulario: FormularioSireci = 'F5_2'): string {
  return `SIRECI-${nombreFormulario(formulario)}-${anio}-${String(mes).padStart(2, '0')}.xlsx`;
}

/** Identificación del contratista, interventor o supervisor en una línea: "CC 1061… (DV 3)". */
export function documentoSireci(i: IdentificacionSireci): string {
  const numero = i.nit ?? i.cedulaRut ?? i.cedulaExtranjeria;
  if (!numero) {
    return '';
  }
  return i.dv !== null ? `${numero}-${i.dv}` : numero;
}
