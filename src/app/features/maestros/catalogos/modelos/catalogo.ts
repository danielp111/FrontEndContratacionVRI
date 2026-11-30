/** Catálogo de listas cortas (`CatalogoDTORespuesta` del backend). Se identifica por su código. */
export interface Catalogo {
  id: number;
  /** En mayúsculas (TIPO_IDENTIFICACION). No cambia después de crear: el programa lo usa. */
  codigo: string;
  nombre: string;
  descripcion: string | null;
  /** Inactivo: sus ítems no se ofrecen en los formularios (el selector queda vacío). */
  activo: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Cuerpo para crear (`CatalogoCrearDTOPeticion`). */
export interface CatalogoCrearPeticion {
  codigo: string;
  nombre: string;
  descripcion: string | null;
}

/** Cuerpo para actualizar (`CatalogoActualizarDTOPeticion`): el código no cambia. */
export interface CatalogoActualizarPeticion {
  nombre: string;
  descripcion: string | null;
}

/** Ítem de un catálogo (`CatalogoItemDTORespuesta`). */
export interface CatalogoItem {
  id: number;
  /** Código del catálogo al que pertenece. */
  catalogo: string;
  /** Mnemónico que usa el programa (CC, NIT, NO_PACTADO). No cambia después de crear. */
  codigo: string;
  /** El número que pide el SIRECI ("3" de "3 CÉDULA DE CIUDADANÍA"). Opcional. */
  codigoSireci: string | null;
  nombre: string;
  /** "3 CÉDULA DE CIUDADANÍA", o solo el nombre si no tiene código SIRECI. */
  etiqueta: string;
  /** Posición en los selectores (luego se ordena por nombre). */
  orden: number;
  activo: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Cuerpo para crear un ítem (`CatalogoItemCrearDTOPeticion`). */
export interface ItemCrearPeticion {
  codigo: string;
  codigoSireci: string | null;
  nombre: string;
  /** Sin valor, el backend usa 0. */
  orden: number | null;
}

/** Cuerpo para actualizar un ítem (`CatalogoItemActualizarDTOPeticion`): el código no cambia. */
export interface ItemActualizarPeticion {
  codigoSireci: string | null;
  nombre: string;
  /** Sin valor, el backend conserva el orden actual. */
  orden: number | null;
}

/**
 * Catálogos que el programa usa (`CodigoCatalogo` del backend). Si uno se inactiva, sus selectores
 * quedan vacíos en terceros y contratos.
 */
export const CATALOGOS_DEL_SISTEMA: Readonly<Record<string, string>> = {
  TIPO_IDENTIFICACION: 'terceros y abogados',
  NATURALEZA: 'terceros y el reporte SIRECI',
  TIPO_SEGUIMIENTO: 'contratos',
  TIPO_ANTICIPO: 'contratos',
  TIPO_ADICION: 'modificaciones de contratos',
  FUENTE_FINANCIACION: 'contratos',
  ASEGURADORA: 'pólizas de contratos',
};

export function esCatalogoDelSistema(codigo: string): boolean {
  return Object.hasOwn(CATALOGOS_DEL_SISTEMA, codigo);
}

/** Igual que en el backend: "código SIRECI + nombre", o solo el nombre. */
export function etiquetaItem(codigoSireci: string | null, nombre: string): string {
  return codigoSireci ? `${codigoSireci} ${nombre}` : nombre;
}

export const CODIGO_CATALOGO_MAX = 40;
export const NOMBRE_CATALOGO_MAX = 120;
export const DESCRIPCION_CATALOGO_MAX = 300;
export const CODIGO_ITEM_MAX = 40;
export const CODIGO_SIRECI_MAX = 10;
export const NOMBRE_ITEM_MAX = 150;

/** `CatalogoCrearDTOPeticion`: empieza por letra; letras, números y guion bajo (TIPO_IDENTIFICACION). */
export const PATRON_CODIGO_CATALOGO = /^[A-Za-z][A-Za-z0-9]*(_[A-Za-z0-9]+)*$/;
/** `CatalogoItemCrearDTOPeticion`: letras, números y guion bajo (CC, PAGO_ANTICIPADO). */
export const PATRON_CODIGO_ITEM = /^[A-Za-z0-9]+(_[A-Za-z0-9]+)*$/;
/** Código SIRECI: números, letras, puntos y guiones. */
export const PATRON_CODIGO_SIRECI = /^[0-9A-Za-z.-]+$/;
