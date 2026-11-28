import { Rol } from './rol';

/** Usuario con sesión iniciada. Lo llenará el inicio de sesión con Google. */
export interface UsuarioActual {
  nombre: string;
  correo: string;
  rol: Rol;
  /** Foto de la cuenta de Google. Sin foto se muestran las iniciales. */
  fotoUrl: string | null;
}
