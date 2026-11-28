/** Dependencia de la universidad (`DependenciaDTORespuesta` del backend). */
export interface Dependencia {
  id: number;
  nombre: string;
  activo: boolean;
  /** Fecha y hora sin zona (America/Bogota), ej. "2026-11-27T17:36:00". */
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** Cuerpo para crear o actualizar (`DependenciaDTOPeticion`). */
export interface DependenciaPeticion {
  nombre: string;
}

/** Máximo de caracteres del nombre (`dependencia.nombre VARCHAR(200)`). */
export const NOMBRE_DEPENDENCIA_MAX = 200;
