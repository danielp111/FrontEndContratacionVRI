import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';

import { AuthService } from '@core/autenticacion/auth.service';
import { environment } from '@env/environment';

/**
 * Agrega `Authorization: Bearer <token>` a las llamadas a la API del sistema (no a otros sitios), salvo
 * que la petición ya traiga uno (el login envía el ID token recién recibido a `GET /api/auth/yo`).
 *
 * Si el backend responde 401 con una sesión abierta (el token dejó de ser válido), termina la sesión:
 * avisa y lleva a /login recordando la pantalla actual. Si la sesión ya había vencido, la terminó
 * `AuthService.token()` al armar la petición. Durante el login no hay sesión: el 401 lo maneja la
 * pantalla de login.
 */
export const autenticacionInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const auth = inject(AuthService);

  const esApi = peticion.url.startsWith(`${environment.apiUrl}/`);
  const token = esApi && !peticion.headers.has('Authorization') ? auth.token() : null;
  const conToken = token ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : peticion;

  return siguiente(conToken).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401 && esApi && auth.sesion() !== null) {
        auth.terminarSesion();
      }
      return throwError(() => error);
    }),
  );
};
