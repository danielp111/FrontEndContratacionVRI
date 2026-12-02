import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '@core/autenticacion/auth.service';
import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

/**
 * Pantallas de ciertos roles: `canActivate: [rolGuard('ADMIN')]`. Si el rol no puede usarla (por
 * ejemplo, alguien escribió la dirección a mano), lleva a /inicio y lo avisa. Es solo para la
 * experiencia de usuario: el backend responde 403 a lo que el rol no puede hacer.
 * Va después de `sesionGuard`, que ya exige la sesión.
 */
export function rolGuard(...roles: readonly Rol[]): CanActivateFn {
  return () => {
    // Inyectar AuthService restaura la sesión guardada (y con ella el usuario actual).
    inject(AuthService);
    if (inject(UsuarioActualService).tieneRol(...roles)) {
      return true;
    }
    inject(NotificacionService).seguridad(
      'No tiene permiso para abrir esa pantalla',
      'Su rol no puede usarla. Si la necesita, pídale acceso al administrador del sistema.',
    );
    return inject(Router).createUrlTree(['/inicio']);
  };
}
