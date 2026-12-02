import { Rol } from '@core/modelos/rol';

/**
 * Cuenta de acceso con Google (dominio `usuario` del backend, `/api/usuarios`, solo ADMIN). No hay
 * contraseña: la persona entra con su cuenta institucional y el sistema la reconoce por el correo.
 */
export interface Usuario {
  id: number;
  correo: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  /** Ya ingresó alguna vez con Google: desde entonces su correo no se puede cambiar. */
  vinculadoConGoogle: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

/** `UsuarioDTOPeticion`: el google_id no se envía, lo llena el primer ingreso. */
export interface UsuarioPeticion {
  correo: string;
  nombre: string;
  rol: Rol;
}

export const CORREO_USUARIO_MAX = 120;
export const NOMBRE_USUARIO_MAX = 150;

/** Igual que `Textos.PATRON_CORREO_UNICAUCA` del backend. */
export const PATRON_CORREO_UNICAUCA = /^[^@\s]+@unicauca\.edu\.co$/i;

/** Qué puede hacer cada rol, para elegirlo con conocimiento. */
export const DESCRIPCIONES_ROL: Readonly<Record<Rol, string>> = {
  ADMIN: 'Administra usuarios, catálogos y todos los contratos, incluidos pagos, certificación de pago y liquidación.',
  ABOGADO:
    'Crea sus contratos y los lleva hasta el acta de inicio. Ve y edita solo los suyos. Necesita además sus datos de abogado.',
  VICERRECTOR: 'Vicerrector de Investigaciones: por ahora solo consulta.',
};
