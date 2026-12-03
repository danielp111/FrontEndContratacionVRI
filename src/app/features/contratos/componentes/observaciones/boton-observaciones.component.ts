import { Component, computed, inject, input } from '@angular/core';

import { TooltipDirective } from '@shared/directivas/tooltip.directive';

import { ObservacionesContratoEstado } from './observaciones-contrato.estado';

/**
 * Botón junto a la etiqueta de un campo: abre el panel de observaciones de ese campo y muestra
 * cuántas tiene pendientes. El número va además en el texto para lectores de pantalla. Para quien
 * solo las lee (abogado) aparece únicamente en los campos que tienen observaciones.
 */
@Component({
  selector: 'app-boton-observaciones',
  imports: [TooltipDirective],
  template: `
    <!-- Quien solo lee las observaciones (abogado) no ve el botón en un campo sin observaciones. -->
    @if (estado.gestiona() || total() > 0) {
    <button
      type="button"
      class="boton-observaciones"
      [class.boton-observaciones--pendientes]="pendientes() > 0"
      [attr.aria-label]="descripcion()"
      [appTooltip]="descripcion()"
      (click)="estado.abrir(campo())"
    >
      <span class="material-symbols-outlined" aria-hidden="true">{{ total() ? 'comment' : 'add_comment' }}</span>
      @if (pendientes() > 0) {
        <span class="boton-observaciones__cuenta" aria-hidden="true">{{ pendientes() }}</span>
      }
    </button>
    }
  `,
  styleUrl: './boton-observaciones.component.scss',
})
export class BotonObservacionesComponent {
  /** Código del campo (`CampoContrato` del backend). */
  readonly campo = input.required<string>();

  protected readonly estado = inject(ObservacionesContratoEstado);

  protected readonly pendientes = computed(() => this.estado.conteo().porCampo[this.campo()]?.pendientes ?? 0);
  protected readonly total = computed(() => this.estado.conteo().porCampo[this.campo()]?.total ?? 0);

  protected readonly descripcion = computed(() => {
    const etiqueta = this.estado.etiqueta(this.campo());
    const pendientes = this.pendientes();
    if (pendientes > 0) {
      return `Observaciones de «${etiqueta}»: ${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}`;
    }
    return this.total() > 0 ? `Observaciones de «${etiqueta}» (todas resueltas)` : `Agregar una observación a «${etiqueta}»`;
  });
}
