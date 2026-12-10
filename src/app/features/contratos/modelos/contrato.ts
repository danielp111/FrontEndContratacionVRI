/**
 * Contrato (dominio `contrato` del backend, `/api/contratos`). El número (serie/consecutivo) lo
 * asigna el backend al crear; el estado lo calcula a partir de las fechas. Los nombres de campos
 * son los del backend. Los contratos migrados con un número de formato antiguo ("11 de 2015") traen
 * `numeroHeredado` y no tienen consecutivo: ese número es el principal, de solo lectura.
 */

import type { Suspension } from './suspension';

export type EstadoContrato =
  | 'EN_TRAMITE'
  | 'SUSCRITO'
  | 'EN_EJECUCION'
  | 'SUSPENDIDO'
  | 'TERMINADO'
  | 'LIQUIDADO'
  | 'ANULADO';

export const ESTADOS_CONTRATO: readonly EstadoContrato[] = [
  'EN_TRAMITE',
  'SUSCRITO',
  'EN_EJECUCION',
  'SUSPENDIDO',
  'TERMINADO',
  'LIQUIDADO',
  'ANULADO',
];

/** Texto visible del estado (nunca el enumerado). */
export const ETIQUETAS_ESTADO: Readonly<Record<EstadoContrato, string>> = {
  EN_TRAMITE: 'En trámite',
  SUSCRITO: 'Suscrito',
  EN_EJECUCION: 'En ejecución',
  SUSPENDIDO: 'Suspendido',
  TERMINADO: 'Terminado',
  LIQUIDADO: 'Liquidado',
  ANULADO: 'Anulado',
};

/** Modificador de `.vri-estado` ("vri-estado--en-ejecucion"). */
export function claseEstado(estado: EstadoContrato): string {
  return `vri-estado--${estado.toLowerCase().replace(/_/g, '-')}`;
}

/** Naturaleza del gasto (`NaturalezaGasto`). */
export type NaturalezaGasto = 'I' | 'SPI';

export const ETIQUETAS_NATURALEZA_GASTO: Readonly<Record<NaturalezaGasto, string>> = {
  I: 'I - Inversión',
  SPI: 'SPI - Servicios personales indirectos',
};

/** Campos calculados (`ResumenContratoDTORespuesta`): nulos mientras falten los datos de los que salen. */
export interface ResumenContrato {
  valorInicial: number | null;
  adicionesValor: number | null;
  valorFinal: number | null;
  plazoDias: number | null;
  adicionesDias: number | null;
  plazoTotal: number | null;
  /** VALOR, TIEMPO, VALOR_TIEMPO o SIN_ADICION. */
  tipoAdicion: string | null;
  valorAnticipo: number | null;
  pagosAcumulados: number | null;
  pagosRegistrados: number;
  numeroPagosPactados: number | null;
  saldo: number | null;
  valorDiario: number | null;
  diasEjecutados: number | null;
  avanceFisicoProgramado: number | null;
  avanceFisicoReal: number | null;
  avancePresupuestalProgramado: number | null;
  avancePresupuestalReal: number | null;
  /** AAAA-MM-DD. */
  fechaTerminacionEstimada: string | null;
  /**
   * Sugerencia para la fecha de terminación pactada: inicio + plazo total contado en meses comerciales
   * de 30 días. El dato oficial es el que escribe el abogado.
   */
  fechaTerminacionPactadaSugerida: string | null;
  /** "2026-1" o "2026-2". */
  semestreFinalizacion: string | null;
}

/** `PresupuestoDTORespuesta`. */
export interface PresupuestoContrato {
  rubroId: number | null;
  rubroCodigo: string | null;
  /** Dependencia de afectación: el nombre del rubro. */
  dependenciaAfectacion: string | null;
  proyectoId: number | null;
  proyectoNombre: string | null;
  paa: string | null;
  fuenteFinanciacionId: number | null;
  fuenteFinanciacionEtiqueta: string | null;
  recursosDeConvenio: boolean | null;
  entidadFinanciadoraId: number | null;
  entidadFinanciadoraNombre: string | null;
  entidadFinanciadoraNit: string | null;
  entidadFinanciadoraDv: string | null;
  dependenciaSolicitanteId: number | null;
  dependenciaSolicitanteNombre: string | null;
  naturalezaGasto: NaturalezaGasto | null;
  tipoAnticipoId: number | null;
  tipoAnticipoEtiqueta: string | null;
  valorAnticipo: number | null;
  /** Calculado: valor del anticipo × 100 ÷ valor inicial. */
  porcentajeAnticipo: number | null;
  fechaCertificacionPago: string | null;
}

/** `ContratoDTORespuesta`. */
export interface Contrato {
  id: number;
  /** "6.1-17.13/023", o el número heredado de un contrato migrado ("11 de 2015"). */
  numero: string;
  /** Número original de un contrato migrado con formato antiguo; null (o ausente) en los demás. */
  numeroHeredado?: string | null;
  serieCodigo: string;
  anio: number;
  /** Null en los contratos migrados con número heredado. */
  consecutivo: number | null;
  estado: EstadoContrato;
  tipoContratoId: number;
  tipoContratoNombre: string;
  responsableId: number;
  responsableNombre: string;
  claseContratoId: number | null;
  /** "23 PRESTACIÓN DE SERVICIOS". */
  claseContratoEtiqueta: string | null;
  otraClase: string | null;
  objeto: string;
  contratistaId: number | null;
  contratistaNombre: string | null;
  contratistaDocumento: string | null;
  ordenadorGastoId: number | null;
  ordenadorNombre: string | null;
  ordenadorCedula: string | null;
  ordenadorCargo: string | null;
  tipoSeguimientoId: number | null;
  tipoSeguimientoEtiqueta: string | null;
  valorSinIva: number | null;
  iva: number | null;
  /** Calculado: valor sin IVA + IVA. */
  valorInicial: number | null;
  plazoDias: number | null;
  numeroPagos: number | null;
  fechaSuscripcion: string | null;
  fechaInicio: string | null;
  /** La que pactan el acta de inicio y las prórrogas; es la que se reporta al SIRECI (columna AO). */
  fechaTerminacionPactada: string | null;
  /** La real. */
  fechaTerminacion: string | null;
  fechaActaFinal: string | null;
  motivoAnulacion: string | null;
  fechaAnulacion: string | null;
  /** La suspensión que cubre la fecha de hoy (el contrato está SUSPENDIDO), o null. */
  suspensionVigente: Suspension | null;
  presupuesto: PresupuestoContrato;
  resumen: ResumenContrato | null;
  observacionesPendientes: number;
  /** Avisos que no impiden guardar (posible fraccionamiento, adiciones altas…). */
  advertencias: string[] | null;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Fila de los listados (`ContratoResumenDTORespuesta`). */
export interface ContratoFila {
  id: number;
  /** "6.1-17.13/023", o el número heredado de un contrato migrado. */
  numero: string;
  /** Número original de un contrato migrado con formato antiguo; null (o ausente) en los demás. */
  numeroHeredado?: string | null;
  anio: number;
  estado: EstadoContrato;
  tipoContratoNombre: string;
  objeto: string;
  contratistaId: number | null;
  contratistaNombre: string | null;
  contratistaDocumento: string | null;
  responsableId: number;
  responsableNombre: string;
  valorInicial: number | null;
  plazoDias: number | null;
  fechaSuscripcion: string | null;
  fechaInicio: string | null;
  fechaTerminacion: string | null;
  valorFinal: number | null;
  saldo: number | null;
  avanceFisicoReal: number | null;
  avancePresupuestalReal: number | null;
  observacionesPendientes: number;
}

/** `PresupuestoDTOPeticion`: la fecha de certificación de pago va en el cierre. */
export interface PresupuestoPeticion {
  rubroId: number | null;
  proyectoId: number | null;
  paa: string | null;
  fuenteFinanciacionId: number | null;
  recursosDeConvenio: boolean | null;
  entidadFinanciadoraId: number | null;
  dependenciaSolicitanteId: number | null;
  naturalezaGasto: NaturalezaGasto | null;
  tipoAnticipoId: number | null;
  valorAnticipo: number | null;
}

/** `ContratoDTOPeticion`: formulario completo (lo que no se envía queda vacío). */
export interface ContratoPeticion {
  responsableId: number;
  claseContratoId: number | null;
  otraClase: string | null;
  objeto: string;
  contratistaId: number | null;
  ordenadorGastoId: number | null;
  tipoSeguimientoId: number | null;
  valorSinIva: number | null;
  iva: number | null;
  plazoDias: number | null;
  numeroPagos: number | null;
  fechaSuscripcion: string | null;
  fechaInicio: string | null;
  fechaTerminacionPactada: string | null;
  fechaTerminacion: string | null;
  presupuesto: PresupuestoPeticion;
}

/** `ContratoCrearDTOPeticion`: basta con tipo, año, responsable y objeto. */
export interface ContratoCrearPeticion extends Partial<ContratoPeticion> {
  tipoContratoId: number;
  anio: number;
  responsableId: number;
  objeto: string;
}

/** `ContratoCierreDTOPeticion` (solo ADMIN): lo que no se envía queda vacío. */
export interface CierrePeticion {
  fechaTerminacion: string | null;
  fechaActaFinal: string | null;
  fechaCertificacionPago: string | null;
}

/** Filtros de `GET /api/contratos`. */
export interface FiltroContratos {
  /**
   * Número completo ("6.1-17.13/023"), solo el consecutivo ("23"), solo la serie, o parte del número
   * heredado de un contrato migrado ("11 de 2015"): el backend busca en los dos.
   */
  numero?: string;
  anio?: number;
  estado?: EstadoContrato;
  tipoContratoId?: number;
  claseContratoId?: number;
  responsableId?: number;
  /** Prefijo del documento o parte del nombre. */
  contratista?: string;
  /** Parte del objeto o del número heredado. */
  texto?: string;
  /** true: solo los que tienen observaciones pendientes; false: solo los que no tienen. */
  conObservaciones?: boolean;
  pagina: number;
  tamanio: number;
}

/** Supervisor o interventor (`RolSeguimiento`). */
export type RolSeguimiento = 'SUPERVISOR' | 'INTERVENTOR';

export const ETIQUETAS_ROL_SEGUIMIENTO: Readonly<Record<RolSeguimiento, string>> = {
  SUPERVISOR: 'Supervisor',
  INTERVENTOR: 'Interventor',
};

/** `SeguimientoDTORespuesta`. */
export interface Seguimiento {
  id: number;
  rol: RolSeguimiento;
  terceroId: number;
  nombre: string;
  tipoIdentificacion: string;
  numeroDocumento: string;
  dv: string | null;
  desde: string;
  hasta: string | null;
  vigente: boolean;
}

/** `SeguimientoDTOPeticion`. */
export interface SeguimientoPeticion {
  rol: RolSeguimiento;
  terceroId: number;
  desde: string;
  hasta: string | null;
}

/** Adición (otrosí) del contrato (`ModificacionDTORespuesta`). */
export interface Modificacion {
  id: number;
  tipoAdicionId: number;
  /** VALOR, TIEMPO o VALOR_TIEMPO. */
  tipoAdicionCodigo: string;
  /** "1 ADICIÓN EN VALOR…" (código SIRECI y nombre). */
  tipoAdicionEtiqueta: string;
  valor: number | null;
  dias: number | null;
  /** AAAA-MM-DD. */
  fecha: string;
  documento: string | null;
  observacion: string | null;
  /** Avisos que no impiden guardar (adiciones en valor por encima del 50 % del valor inicial). */
  advertencias: string[];
}

/** `ModificacionDTOPeticion`: en valor exige valor; en tiempo exige días; en ambos, los dos. */
export interface ModificacionPeticion {
  tipoAdicionId: number;
  valor: number | null;
  dias: number | null;
  fecha: string;
  documento: string | null;
  observacion: string | null;
}

/**
 * Qué pide cada tipo de adición (`TIPO_ADICION`), como el backend. SIN_ADICION no se registra: un
 * contrato sin adiciones simplemente no tiene ninguna.
 */
export const DATOS_TIPO_ADICION: Readonly<Record<string, { valor: boolean; dias: boolean }>> = {
  VALOR: { valor: true, dias: false },
  TIEMPO: { valor: false, dias: true },
  VALOR_TIEMPO: { valor: true, dias: true },
};

export const LIMITES_MODIFICACION = { documento: 200, observacion: 390 } as const;

/** CDP o RP: comparten forma y reglas; la ruta (`/cdp`, `/rp`) dice cuál. */
export type TipoDocumentoPresupuestal = 'cdp' | 'rp';

/** CDP o RP del contrato. Valor y fecha son opcionales (los migrados del Excel solo traen el número). */
export interface DocumentoPresupuestal {
  id: number;
  /** Único por contrato; el backend lo guarda en mayúsculas. */
  numero: string;
  valor: number | null;
  fecha: string | null;
  /** Avisos que no impiden guardar (los CDP no cubren el valor final). */
  advertencias: string[];
}

export interface DocumentoPresupuestalPeticion {
  numero: string;
  valor: number | null;
  fecha: string | null;
}

export const LIMITES_DOCUMENTO_PRESUPUESTAL = { numero: 40 } as const;

/** Código UNSPSC del contrato (clasificación de bienes y servicios de SECOP II): 8 dígitos. */
export interface CodigoUnspsc {
  id: number;
  codigo: string;
}

/** 8 dígitos; se aceptan espacios entre grupos ("80 11 16 00"), que se quitan. */
export function limpiarUnspsc(codigo: string): string {
  return codigo.replace(/\s/g, '');
}

export const PATRON_UNSPSC = /^\d{8}$/;

/**
 * Elemento de una lista oficial del SIRECI de solo lectura (tipos de garantía, riesgos asegurados).
 * `etiqueta` = código + nombre ("1 PÓLIZA"). Los textos se muestran exactamente como llegan: el
 * SIRECI los compara letra por letra (abreviaturas, errores y espacios dobles a propósito), y dos
 * elementos pueden tener el mismo nombre: se identifican siempre por `id`.
 */
export interface OpcionSireci {
  id: number;
  codigo: number;
  nombre: string;
  etiqueta: string;
}

/**
 * Póliza (garantía) del contrato. La aseguradora es del catálogo ASEGURADORA. El tipo de garantía y
 * los riesgos asegurados (listas del SIRECI) son opcionales: null en las pólizas que no los tienen.
 */
export interface Poliza {
  id: number;
  /** Único por contrato; el backend lo guarda en mayúsculas. */
  numero: string;
  aseguradoraId: number;
  aseguradoraNombre: string;
  /** Opcional (AAAA-MM-DD). */
  vigenciaHasta: string | null;
  tipoGarantiaId: number | null;
  tipoGarantiaEtiqueta: string | null;
  riesgoAseguradoId: number | null;
  riesgoAseguradoEtiqueta: string | null;
}

/** Formulario completo (PUT): lo que no se envía queda vacío. */
export interface PolizaPeticion {
  numero: string;
  aseguradoraId: number;
  vigenciaHasta: string | null;
  tipoGarantiaId: number | null;
  riesgoAseguradoId: number | null;
}

export const LIMITES_POLIZA = { numero: 40 } as const;

/** Códigos de los catálogos que usa el contrato (`catalogo_item.codigo`). */
export const ANTICIPO_NO_PACTADO = 'NO_PACTADO';

/**
 * Roles que admite el tipo de seguimiento, igual que el backend: SUPERVISOR solo supervisor,
 * INTERVENTOR solo interventor y cualquier otro (INTERVENTOR_SUPERVISOR) ambos.
 */
export function rolesAdmitidos(codigoTipo: string | null | undefined): RolSeguimiento[] {
  if (!codigoTipo) return [];
  if (codigoTipo === 'SUPERVISOR') return ['SUPERVISOR'];
  if (codigoTipo === 'INTERVENTOR') return ['INTERVENTOR'];
  return ['SUPERVISOR', 'INTERVENTOR'];
}

/** Las series de convenio (6.1-18.x) usan las clases del ámbito CONVENIO. */
export function esSerieDeConvenio(serieCodigo: string): boolean {
  return serieCodigo.startsWith('6.1-18.');
}

/**
 * Series de contratos interadministrativos: se reportan en el F5.4 con la clase de convenio
 * "1 CONTRATO / CONVENIO INTERADMINISTRATIVO". Repite `vri.sireci.series-interadministrativas` del
 * backend, que es quien valida.
 */
export const SERIES_INTERADMINISTRATIVAS: readonly string[] = ['6.1-17.17'];

/** Código SIRECI de la clase de convenio "1 CONTRATO / CONVENIO INTERADMINISTRATIVO". */
export const CLASE_INTERADMINISTRATIVA = 1;

/** Caracteres del objeto que admite el SIRECI: uno más largo se guarda y se reporta completo, con un aviso. */
export const OBJETO_MAXIMO_SIRECI = 390;

export function esSerieInteradministrativa(serieCodigo: string): boolean {
  return SERIES_INTERADMINISTRATIVAS.includes(serieCodigo);
}

/** ¿El contrato va al formulario F5.4 del SIRECI (convenios y contratos interadministrativos)? */
export function seReportaEnF54(serieCodigo: string): boolean {
  return esSerieDeConvenio(serieCodigo) || esSerieInteradministrativa(serieCodigo);
}

/**
 * Clases que admite la serie, como valida el backend: las series de convenio, las de su ámbito; la
 * interadministrativa, solo la clase de convenio 1; las demás, las del ámbito CONTRATO.
 */
export function clasesDeLaSerie<T extends { ambito: string; codigoSireci: number }>(
  serieCodigo: string,
  clases: readonly T[],
): T[] {
  if (esSerieInteradministrativa(serieCodigo)) {
    return clases.filter((c) => c.ambito === 'CONVENIO' && c.codigoSireci === CLASE_INTERADMINISTRATIVA);
  }
  const ambito = esSerieDeConvenio(serieCodigo) ? 'CONVENIO' : 'CONTRATO';
  return clases.filter((c) => c.ambito === ambito);
}

/** Valor inicial = valor sin IVA + IVA (null si falta alguno, como el backend). */
export function valorInicial(valorSinIva: number | null, iva: number | null): number | null {
  if (valorSinIva === null || iva === null) {
    return null;
  }
  return Math.round((valorSinIva + iva) * 100) / 100;
}

/**
 * Fecha de terminación pactada sugerida (`CalculadoraResumen.sumarDiasComerciales` del backend): último
 * día de un plazo de `dias` días que empieza en `inicio`, contado en meses comerciales de 30 días. El 31
 * cuenta como 30 y, si el resultado cae en un día que el mes no tiene (30 de febrero), se toma el último
 * día del mes. Ej.: inicio 2026-01-16 y 90 días → 2026-04-15. Fechas AAAA-MM-DD; null sin inicio o plazo.
 */
export function terminacionPactadaSugerida(inicio: string | null, dias: number | null): string | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(inicio ?? '');
  if (!partes || dias === null || !Number.isInteger(dias) || dias <= 0) {
    return null;
  }
  const base = Number(partes[1]) * 360 + (Number(partes[2]) - 1) * 30 + (Math.min(Number(partes[3]), 30) - 1);
  const fin = base + dias - 1;
  const anio = Math.floor(fin / 360);
  const resto = fin % 360;
  const mes = Math.floor(resto / 30) + 1;
  const diasDelMes = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const dia = Math.min((resto % 30) + 1, diasDelMes);
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${anio}-${dos(mes)}-${dos(dia)}`;
}

/** Porcentaje del anticipo sobre el valor inicial, con 2 decimales. */
export function porcentajeAnticipo(valorAnticipo: number | null, inicial: number | null): number | null {
  if (valorAnticipo === null || inicial === null || inicial <= 0) {
    return null;
  }
  return Math.round((valorAnticipo * 10000) / inicial) / 100;
}

/** Años en los que se puede crear un contrato: el actual y los `aniosAtras` anteriores (por defecto 1). */
export function aniosParaCrear(actual = new Date().getFullYear(), aniosAtras = 1): number[] {
  return Array.from({ length: aniosAtras + 1 }, (_, i) => actual - i);
}

/** Texto bajo el número principal de un contrato migrado: su número no lo asignó el sistema. */
export const NOTA_NUMERO_HEREDADO = 'Número anterior al sistema';

/** Número que se muestra: el heredado si lo tiene, si no el del sistema. */
export function numeroPrincipal(c: { numero: string; numeroHeredado?: string | null }): string {
  return c.numeroHeredado ?? c.numero;
}

/**
 * El buscador del listado usa un solo campo: si parece un número de contrato (empieza por dígito)
 * se busca por número; si no, por texto. Los dos filtros del backend comparan también con el número
 * anterior al sistema, así que "11 de 2015" y "CONV-37829953 de 2015" se encuentran igual.
 */
export function separarBusquedaContrato(texto: string): { numero?: string; texto?: string } {
  const limpio = texto.trim();
  if (limpio === '') {
    return {};
  }
  return /^\d/.test(limpio) ? { numero: limpio } : { texto: limpio };
}

export const LIMITES_CONTRATO = {
  /** El SIRECI admite 390 (`OBJETO_MAXIMO_SIRECI`): más da un aviso, no un error. */
  objeto: 1000,
  otraClase: 150,
  paa: 40,
  motivo: 390,
  numeroPagos: 999,
  /** `@Digits(integer = 16, fraction = 2)`. */
  valorMaximo: 9_999_999_999_999_999.99,
} as const;
