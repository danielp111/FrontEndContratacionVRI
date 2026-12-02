/**
 * Proyecto de investigación (dominio `proyecto` del backend, `/api/proyectos`). La llave es el código
 * institucional que asigna la VRI (p. ej. 5019): se digita al crear y no cambia después.
 */
export interface Proyecto {
  idProyecto: number;
  nombre: string;
  directorTerceroId: number;
  directorNombre: string;
  directorDocumento: string;
  /** Solo dígitos, o null. */
  bpin: string | null;
  activo: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Opción de los selectores del contrato (`ProyectoOpcionDTORespuesta`): solo activos. */
export interface ProyectoOpcion {
  idProyecto: number;
  nombre: string;
  /** "5019 - Nombre del proyecto". */
  etiqueta: string;
  directorNombre: string;
}

/** `ProyectoCrearDTOPeticion`. */
export interface ProyectoCrearPeticion {
  idProyecto: number;
  nombre: string;
  directorTerceroId: number;
  bpin: string | null;
}

/** `ProyectoActualizarDTOPeticion`: el código va en la URL y no cambia. */
export type ProyectoActualizarPeticion = Omit<ProyectoCrearPeticion, 'idProyecto'>;

/** Filtros de `GET /api/proyectos`: código es prefijo; nombre, contenido; director, nombre o documento. */
export interface FiltroProyectos {
  id?: string;
  nombre?: string;
  director?: string;
  activo?: boolean;
  pagina: number;
  tamanio: number;
}

export const NOMBRE_PROYECTO_MAX = 400;
export const BPIN_MAX = 20;
/** El código es un INT del backend (`Integer`): máximo 2.147.483.647, 10 dígitos. */
export const CODIGO_PROYECTO_MAX = 2_147_483_647;

/** BPIN sin espacios, como lo guarda el backend ("2023 0001 0012" → "202300010012"). */
export function limpiarBpin(bpin: string): string {
  return bpin.replace(/\s+/g, '');
}

/** "5019 - Nombre del proyecto": así aparece en el selector del contrato. */
export function etiquetaProyecto(codigo: number | string, nombre: string): string {
  return `${codigo} - ${nombre}`;
}

/**
 * La búsqueda del listado usa un solo campo: si son solo dígitos, se busca como inicio del código;
 * si no, como parte del nombre.
 */
export function separarBusquedaProyecto(texto: string): { id?: string; nombre?: string } {
  const limpio = texto.trim();
  if (limpio === '') {
    return {};
  }
  return /^\d{1,10}$/.test(limpio) ? { id: limpio } : { nombre: limpio };
}
