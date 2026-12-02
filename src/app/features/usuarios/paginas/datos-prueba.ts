import { Rol } from '@core/modelos/rol';

import { Usuario } from '../modelos/usuario';

/** Cuenta de prueba, activa y que aún no ha ingresado con Google. */
export function cuenta(id: number, nombre: string, rol: Rol, cambios: Partial<Usuario> = {}): Usuario {
  return {
    id,
    correo: `${nombre.toLowerCase().split(' ')[0]}@unicauca.edu.co`,
    nombre,
    rol,
    activo: true,
    vinculadoConGoogle: false,
    creadoEn: null,
    actualizadoEn: null,
    ...cambios,
  };
}
