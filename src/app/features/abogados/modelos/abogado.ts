/**
 * Datos profesionales del abogado (dominio `abogado` del backend, `/api/abogados`). Enlaza la cuenta
 * de Google (usuario con rol ABOGADO) con el responsable de los contratos (`contrato.responsable_id`).
 */
export type TipoVinculacion = 'PLANTA' | 'CONTRATISTA';

export const ETIQUETAS_VINCULACION: Readonly<Record<TipoVinculacion, string>> = {
  PLANTA: 'De planta',
  CONTRATISTA: 'Contratista',
};

export interface Abogado {
  id: number;
  usuarioId: number;
  usuarioCorreo: string;
  tipoIdentificacionId: number;
  tipoIdentificacionEtiqueta: string;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  correoInstitucional: string | null;
  telefono: string | null;
  tarjetaProfesional: string | null;
  cargo: string | null;
  tipoVinculacion: TipoVinculacion;
  dependenciaId: number | null;
  dependenciaNombre: string | null;
  /** AAAA-MM-DD. */
  fechaIngreso: string | null;
  activo: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** `AbogadoDTOPeticion` (solo ADMIN). */
export interface AbogadoPeticion {
  usuarioId: number;
  tipoIdentificacionId: number;
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  correoInstitucional: string | null;
  telefono: string | null;
  tarjetaProfesional: string | null;
  cargo: string | null;
  tipoVinculacion: TipoVinculacion;
  dependenciaId: number | null;
  fechaIngreso: string | null;
}

/** Lo que el propio abogado puede cambiar de su ficha (`PUT /api/abogados/yo`). */
export interface DatosContactoPeticion {
  correoInstitucional: string | null;
  telefono: string | null;
  tarjetaProfesional: string | null;
}

export const LIMITES_ABOGADO = {
  numeroDocumento: 20,
  nombres: 100,
  apellidos: 100,
  correoInstitucional: 120,
  telefono: 20,
  tarjetaProfesional: 40,
  cargo: 120,
} as const;

export function nombreCompleto(a: Pick<Abogado, 'nombres' | 'apellidos'>): string {
  return `${a.nombres} ${a.apellidos}`;
}
