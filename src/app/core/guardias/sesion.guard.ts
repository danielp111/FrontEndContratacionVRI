import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '@core/autenticacion/auth.service';

/**
 * Pantallas internas: sin sesión vigente lleva a /login y recuerda a dónde iba (`?volver=`),
 * para regresar allí después de iniciar sesión.
 */
export const sesionGuard: CanActivateFn = (_ruta, estado) => {
  if (inject(AuthService).haySesion()) {
    return true;
  }
  const volver = estado.url && estado.url !== '/' ? { volver: estado.url } : undefined;
  return inject(Router).createUrlTree(['/login'], { queryParams: volver });
};

/** Pantalla de login: con sesión vigente no tiene sentido mostrarla; lleva a /inicio. */
export const sinSesionGuard: CanActivateFn = () =>
  inject(AuthService).haySesion() ? inject(Router).createUrlTree(['/inicio']) : true;

/**
 * Ruta de regreso segura: solo rutas internas ("/catalogos/rubros"), nunca otro sitio
 * ("//sitio.com" o "https://…"), para que `?volver=` no sirva para redirigir fuera del sistema.
 */
export function rutaDeRegreso(volver: string | null | undefined): string {
  return volver && volver.startsWith('/') && !volver.startsWith('//') && !volver.startsWith('/login')
    ? volver
    : '/inicio';
}
