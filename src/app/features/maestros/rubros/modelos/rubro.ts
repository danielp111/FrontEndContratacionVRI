/** Rubro presupuestal (`RubroDTORespuesta` del backend). */
export interface Rubro {
  id: number;
  /** Texto, no número: conserva ceros a la izquierda, puntos y guiones. */
  codigo: string;
  /** Es la "dependencia de afectación" del contrato. Puede repetirse entre rubros. */
  nombre: string;
  /** "1052002 - Museo de Historia Natural", como se ve en los selectores. */
  etiqueta: string;
  activo: boolean;
  /** Falso si ya hay contratos con el rubro: el código queda fijo. */
  codigoEditable: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Cuerpo para crear o actualizar (`RubroDTOPeticion`). */
export interface RubroPeticion {
  codigo: string;
  nombre: string;
}

/** Filtros de `GET /api/rubros`. */
export interface FiltroRubros {
  /** Prefijo del código o parte del nombre. */
  texto?: string;
  activo?: boolean;
  /** Desde 0. */
  pagina: number;
  tamanio: number;
}

export const CODIGO_RUBRO_MAX = 40;
export const NOMBRE_RUBRO_MAX = 300;

/** Igual que `RubroDTOPeticion`: números y letras separados por punto o guion, sin espacios. */
export const PATRON_CODIGO_RUBRO = /^[0-9A-Za-z]+([.-][0-9A-Za-z]+)*$/;
