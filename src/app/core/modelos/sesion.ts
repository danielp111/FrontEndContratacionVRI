import { Rol } from './rol';

/**
 * Respuesta de `GET /api/auth/yo` (`UsuarioAutenticado` del backend): el usuario del sistema que
 * corresponde al token. 403 si no está registrado o está inactivo (los usuarios los crea un ADMIN).
 */
export interface UsuarioAutenticado {
  id: number;
  correo: string;
  nombre: string;
  rol: Rol;
  /** Solo si el usuario tiene datos de abogado: filtra "sus contratos". */
  abogadoId: number | null;
}

/**
 * Sesión guardada en el navegador.
 *
 * El backend es servidor de recursos OAuth2: no emite un token propio. El token de la sesión es el
 * ID token de Google, que se envía en `Authorization: Bearer` en cada petición y vence a la hora.
 */
export interface Sesion {
  /** ID token de Google. */
  token: string;
  /** Milisegundos desde 1970 en que vence el token (reclamo `exp`). */
  expiraEn: number;
  usuario: UsuarioAutenticado & { fotoUrl: string | null };
}
