import { version } from '../../../../package.json';

/** Nombre completo del sistema, como lo pide el header. */
export const NOMBRE_SISTEMA = 'Sistema de Contratación Directa VRI';

/** Versión de la aplicación, tomada de package.json. */
export const VERSION_APLICACION: string = version;

/**
 * Enlaces institucionales. `null` = la División TIC aún no entrega la dirección,
 * y la pantalla muestra el texto sin enlace con el aviso "por confirmar".
 */
export const ENLACES_INSTITUCIONALES = {
  soporteTecnico: null as string | null,
  politicaProteccionDatos: null as string | null,
  politicaSeguridadInformacion: null as string | null,
};
