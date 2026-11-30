/** Lista del SIRECI a la que pertenece la clase. Cada ámbito tiene su propia numeración. */
export type AmbitoClase = 'CONTRATO' | 'CONVENIO';

export const ETIQUETAS_AMBITO: Readonly<Record<AmbitoClase, string>> = {
  CONTRATO: 'Contrato',
  CONVENIO: 'Convenio',
};

/** Clase de contrato o de convenio según el SIRECI (`ClaseContratoDTORespuesta`). */
export interface ClaseContrato {
  id: number;
  /** Código oficial de la Contraloría. No cambia después de crear. */
  codigoSireci: number;
  /** Texto oficial del SIRECI, con tildes. */
  nombre: string;
  /** No cambia después de crear. */
  ambito: AmbitoClase;
  /** "23 PRESTACIÓN DE SERVICIOS", como se ve en los selectores. */
  etiqueta: string;
  /** Solo "30 OTROS" de contratos: el contrato debe describir la otra clase. */
  esOtros: boolean;
  activo: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Cuerpo para crear (`ClaseContratoCrearDTOPeticion`). */
export interface ClaseContratoCrearPeticion {
  codigoSireci: number;
  nombre: string;
  ambito: AmbitoClase;
}

/** Cuerpo para actualizar (`ClaseContratoActualizarDTOPeticion`): solo cambia el nombre. */
export interface ClaseContratoActualizarPeticion {
  nombre: string;
}

export const NOMBRE_CLASE_MAX = 120;

/** "No se diligencia información en este período": pertenece al reporte SIRECI, no es una clase. */
export const CODIGO_NO_DILIGENCIA = 99_999_998;

/** Mayor entero que acepta el backend (Integer de Java). */
export const CODIGO_SIRECI_MAX = 2_147_483_647;
