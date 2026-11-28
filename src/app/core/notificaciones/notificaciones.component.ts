import { Component, inject } from '@angular/core';

import { NotificacionService, TipoNotificacion } from './notificacion.service';

const ICONOS: Readonly<Record<TipoNotificacion, string>> = {
  exito: 'check_circle',
  info: 'info',
  error: 'error',
  seguridad: 'lock',
  advertencia: 'warning',
};

/** Pinta la notificación actual de `NotificacionService`. Va una sola vez, en la raíz de la app. */
@Component({
  selector: 'app-notificaciones',
  templateUrl: './notificaciones.component.html',
})
export class NotificacionesComponent {
  protected readonly servicio = inject(NotificacionService);
  protected readonly iconos = ICONOS;

  /** Éxito e info se anuncian sin interrumpir; error, seguridad y advertencia sí interrumpen. */
  protected rol(tipo: TipoNotificacion): 'status' | 'alert' {
    return tipo === 'exito' || tipo === 'info' ? 'status' : 'alert';
  }
}
