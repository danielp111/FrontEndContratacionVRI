/**
 * Observaciones sobre un campo del contrato (`contrato_observacion`). No se editan ni se borran:
 * se resuelven una sola vez y, si el problema sigue, se agrega otra. Así queda el historial.
 */

/** `CampoContratoDTORespuesta`: código que se envía y etiqueta que se muestra. */
export interface CampoContrato {
  codigo: string;
  etiqueta: string;
}

/** `ObservacionDTORespuesta`. */
export interface Observacion {
  id: number;
  contratoId: number;
  /** Código del campo, p. ej. VALOR_SIN_IVA. */
  campo: string;
  campoEtiqueta: string;
  texto: string;
  autorId: number | null;
  creadoEn: string | null;
  resuelta: boolean;
  respuesta: string | null;
  resueltaPorId: number | null;
  resueltaEn: string | null;
}

/** `ObservacionDTOPeticion`. */
export interface ObservacionPeticion {
  campo: string;
  texto: string;
}

export interface ConteoCampo {
  total: number;
  pendientes: number;
}

/** `ConteoObservacionesDTORespuesta`: solo aparecen los campos que tienen alguna. */
export interface ConteoObservaciones {
  total: number;
  pendientes: number;
  porCampo: Record<string, ConteoCampo>;
}

/**
 * `PendientesPorTipoDTORespuesta`: observaciones pendientes de un tipo de contrato y en cuántos
 * contratos están. Solo llegan los tipos que tienen alguna, más pendientes primero.
 */
export interface PendientesPorTipo {
  tipoContratoId: number;
  tipoContratoNombre: string;
  /** Serie documental del tipo ("6.1-17.13"). */
  serieCodigo: string;
  pendientes: number;
  contratos: number;
}

export const CONTEO_VACIO: ConteoObservaciones = { total: 0, pendientes: 0, porCampo: {} };

export const TEXTO_OBSERVACION_MAX = 390;

/** Códigos de `CampoContrato` del backend que tiene el formulario principal. */
export type CampoObservable =
  | 'TIPO_CONTRATO'
  | 'RESPONSABLE'
  | 'CLASE_CONTRATO'
  | 'OTRA_CLASE'
  | 'OBJETO'
  | 'CONTRATISTA'
  | 'ORDENADOR_GASTO'
  | 'TIPO_SEGUIMIENTO'
  | 'VALOR_SIN_IVA'
  | 'IVA'
  | 'PLAZO_DIAS'
  | 'NUMERO_PAGOS'
  | 'FECHA_SUSCRIPCION'
  | 'FECHA_INICIO'
  | 'FECHA_TERMINACION_PACTADA'
  | 'FECHA_TERMINACION'
  | 'FECHA_ACTA_FINAL'
  | 'RUBRO'
  | 'PROYECTO'
  | 'PAA'
  | 'FUENTE_FINANCIACION'
  | 'RECURSOS_DE_CONVENIO'
  | 'ENTIDAD_FINANCIADORA'
  | 'DEPENDENCIA_SOLICITANTE'
  | 'NATURALEZA_GASTO'
  | 'TIPO_ANTICIPO'
  | 'VALOR_ANTICIPO'
  | 'FECHA_CERTIFICACION_PAGO'
  | 'SUPERVISOR'
  | 'INTERVENTOR';
