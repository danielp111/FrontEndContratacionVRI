import { HttpErrorResponse } from '@angular/common/http';

/** Cuerpo de error del backend (`excepciones/ErrorRespuesta`). */
export interface ErrorRespuesta {
  codigoError: string;
  mensaje: string;
  codigoHttp: number;
  url?: string;
  metodo?: string;
  fecha?: string;
  /** Solo en errores de validación: campo -> mensaje. */
  errores?: Record<string, string>;
}

const SIN_CONEXION =
  'No se pudo conectar con el servidor. Revise su conexión e intente de nuevo en unos minutos.';
const ERROR_INESPERADO =
  'Ocurrió un error inesperado. Intente de nuevo y, si continúa, comuníquese con soporte técnico.';

function esErrorRespuesta(valor: unknown): valor is ErrorRespuesta {
  return typeof valor === 'object' && valor !== null && typeof (valor as ErrorRespuesta).mensaje === 'string';
}

/** Convierte cualquier error de una petición en un `ErrorRespuesta` con un mensaje para el usuario. */
export function aErrorRespuesta(error: unknown): ErrorRespuesta {
  if (error instanceof HttpErrorResponse) {
    if (esErrorRespuesta(error.error)) {
      return error.error;
    }
    return {
      codigoError: '',
      mensaje: error.status === 0 ? SIN_CONEXION : ERROR_INESPERADO,
      codigoHttp: error.status,
    };
  }
  return { codigoError: '', mensaje: ERROR_INESPERADO, codigoHttp: 0 };
}

/**
 * Mensaje que corresponde a un campo del formulario: el de `errores[campo]` (validación)
 * o el mensaje general si el error es un conflicto (409) sobre ese campo.
 */
export function mensajeDeCampo(
  error: ErrorRespuesta,
  campo: string,
  conflictoEsDelCampo = false,
): string | null {
  if (error.errores?.[campo]) {
    return error.errores[campo];
  }
  if (conflictoEsDelCampo && error.codigoHttp === 409) {
    return error.mensaje;
  }
  return null;
}
