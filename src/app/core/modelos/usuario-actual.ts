import { Rol } from './rol';

/** Usuario con sesión iniciada. Lo llenará el inicio de sesión con Google. */
export interface UsuarioActual {
  /** Id del usuario del sistema (`usuario.id`). */
  id?: number;
  nombre: string;
  correo: string;
  rol: Rol;
  /** Foto de la cuenta de Google. Sin foto se muestran las iniciales. */
  fotoUrl: string | null;
  /** Solo si el usuario tiene datos de abogado: su ficha y "sus contratos". */
  abogadoId?: number | null;
}
