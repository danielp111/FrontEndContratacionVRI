/** Serie documental de la TRD (`SerieDocumentalDTORespuesta`): prefijo del número del contrato. */
export interface SerieDocumental {
  id: number;
  /** Formato TRD, ej. 6.1-17.13. */
  codigo: string;
  /** Lo calcula el backend: verdadero si el código empieza por 6.1-18. */
  esConvenio: boolean;
  /** Inactiva: sus tipos no se ofrecen ni generan números. */
  activo: boolean;
  /** Falso si la serie ya emitió números: el código queda fijo. */
  codigoEditable: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Cuerpo para crear o actualizar una serie (`SerieDocumentalDTOPeticion`). */
export interface SeriePeticion {
  codigo: string;
}

/** Consecutivo de una serie en un año (`ConsecutivoDTORespuesta`). */
export interface Consecutivo {
  serieId: number;
  serieCodigo: string;
  anio: number;
  /** 0 si la serie no ha emitido números ese año. */
  ultimoNumero: number;
  /** Número que recibiría el próximo contrato ("6.1-17.13/109"). Informativo: no lo reserva. */
  siguienteNumero: string;
}

/** Tipo de contrato (`TipoContratoDTORespuesta`). */
export interface TipoContrato {
  id: number;
  nombre: string;
  serieId: number;
  serieCodigo: string;
  esConvenio: boolean;
  /** Inactivo: no se ofrece para contratos nuevos ni genera números. */
  activo: boolean;
  /** Falso si ya hay contratos del tipo: el nombre y la serie quedan fijos. */
  nombreYSerieEditables: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Cuerpo para crear o actualizar un tipo (`TipoContratoDTOPeticion`). */
export interface TipoContratoPeticion {
  nombre: string;
  serieId: number;
}

export const CODIGO_SERIE_MAX = 20;
export const NOMBRE_TIPO_MAX = 80;

/** Formato TRD, igual que `SerieDocumentalDTOPeticion`: 6.1-17.13. */
export const PATRON_CODIGO_SERIE = /^\d+(\.\d+)*-\d+(\.\d+)*$/;

/** Las series de convenio son las 6.1-18.x (igual que el backend). */
export function esCodigoDeConvenio(codigo: string): boolean {
  return codigo.trim().startsWith('6.1-18.');
}

/**
 * Compara códigos TRD por sus números (6.1-17.3 antes que 6.1-17.13). El backend los ordena como
 * texto, que deja 6.1-17.13 antes que 6.1-17.3.
 */
export function compararCodigosSerie(a: string, b: string): number {
  const partesA = a.split(/[.-]/).map(Number);
  const partesB = b.split(/[.-]/).map(Number);
  for (let i = 0; i < Math.max(partesA.length, partesB.length); i++) {
    const diferencia = (partesA[i] ?? -1) - (partesB[i] ?? -1);
    if (diferencia !== 0) {
      return diferencia;
    }
  }
  return 0;
}

/** Años que se ofrecen para consultar consecutivos: el actual y los cuatro anteriores. */
export function aniosRecientes(actual = new Date().getFullYear()): number[] {
  return [0, 1, 2, 3, 4].map((n) => actual - n);
}
