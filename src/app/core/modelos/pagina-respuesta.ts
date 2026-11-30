/**
 * Página de resultados del backend (`comun/fachadaServicios/PaginaRespuesta`).
 * Las búsquedas paginadas reciben `pagina` (desde 0) y `tamanio` (1 a 100).
 */
export interface PaginaRespuesta<T> {
  contenido: T[];
  /** Página actual, desde 0. */
  pagina: number;
  tamanio: number;
  totalElementos: number;
  totalPaginas: number;
  primera: boolean;
  ultima: boolean;
}

/** Página vacía, para el estado inicial de un listado. */
export function paginaVacia<T>(tamanio: number): PaginaRespuesta<T> {
  return { contenido: [], pagina: 0, tamanio, totalElementos: 0, totalPaginas: 0, primera: true, ultima: true };
}
