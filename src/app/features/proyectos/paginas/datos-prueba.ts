import { Proyecto } from '../modelos/proyecto';

/** Proyecto de prueba, activo y con director. */
export function proyecto(idProyecto: number, nombre: string, cambios: Partial<Proyecto> = {}): Proyecto {
  return {
    idProyecto,
    nombre,
    directorTerceroId: 7,
    directorNombre: 'Ana Muñoz',
    directorDocumento: '1061700',
    bpin: null,
    activo: true,
    creadoEn: null,
    actualizadoEn: null,
    ...cambios,
  };
}
