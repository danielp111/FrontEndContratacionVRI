import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { ContratoSuspendidoService } from '@core/eventos/contrato-suspendido.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

/** Código de error del backend: el contrato está suspendido (`ContratoSuspendidoException`). */
export const CODIGO_CONTRATO_SUSPENDIDO = 'GC-0013';

/** Id del contrato de una URL de la API (`…/api/contratos/7/polizas` → 7), o null. */
function contratoDeUrl(url: string): number | null {
  const prefijo = `${environment.apiUrl}/contratos/`;
  if (!url.startsWith(prefijo)) {
    return null;
  }
  const id = url.slice(prefijo.length).split(/[/?]/)[0];
  return /^\d+$/.test(id) ? Number(id) : null;
}

/**
 * Ante un 409 `GC-0013` (el contrato se suspendió y ya no admite el cambio), avisa con una
 * notificación de advertencia y emite el id del contrato en `ContratoSuspendidoService`, para que
 * la pantalla abierta lo recargue. El error sigue su curso: cada pantalla muestra el mensaje del
 * backend junto a lo que se intentó guardar.
 */
export const contratoSuspendidoInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const avisos = inject(ContratoSuspendidoService);
  const notificaciones = inject(NotificacionService);
  return siguiente(peticion).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse &&
        error.status === 409 &&
        (error.error as { codigoError?: string } | null)?.codigoError === CODIGO_CONTRATO_SUSPENDIDO
      ) {
        notificaciones.advertencia(
          'El contrato está suspendido',
          'No se guardó el cambio: mientras dure la suspensión el contrato solo admite adiciones (otrosíes), ' +
            'cambios en sus suspensiones y observaciones. La pantalla se actualizó con el estado actual.',
        );
        const id = contratoDeUrl(peticion.url);
        if (id !== null) {
          avisos.avisar(id);
        }
      }
      return throwError(() => error);
    }),
  );
};
