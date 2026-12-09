import { Component, input } from '@angular/core';

import { formatearFecha } from '@shared/utilidades/formato';

import { Suspension } from '../../modelos/suspension';

/**
 * Aviso fijo de la cabecera del contrato mientras una suspensión cubre la fecha de hoy
 * (`Contrato.suspensionVigente`): periodo, motivo y qué se puede hacer mientras dura.
 */
@Component({
  selector: 'app-aviso-suspension',
  template: `
    @let s = suspension();
    <div class="vri-alerta vri-alerta--advertencia aviso-suspension" role="status">
      <span class="material-symbols-outlined vri-alerta__icono" aria-hidden="true">pause_circle</span>
      <div class="vri-alerta__cuerpo">
        <p class="vri-alerta__titulo">
          Contrato suspendido del {{ formatearFecha(s.fechaInicio) }} al {{ formatearFecha(s.fechaFin) }}
        </p>
        <p class="vri-alerta__texto">
          @if (s.motivo) {
            Motivo: {{ s.motivo }}.
          }
          {{ detalle() }}
        </p>
      </div>
    </div>
  `,
})
export class AvisoSuspensionComponent {
  readonly suspension = input.required<Suspension>();
  /** Qué implica para quien mira la pantalla. */
  readonly detalle = input(
    'Mientras dure solo admite adiciones (otrosíes), cambios en sus suspensiones y observaciones. ' +
      'Vuelve a ejecución al terminar el periodo.',
  );

  protected readonly formatearFecha = formatearFecha;
}
