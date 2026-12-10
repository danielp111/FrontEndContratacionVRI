import { Component, computed, input } from '@angular/core';

import { NOTA_NUMERO_HEREDADO } from '../../modelos/contrato';

/**
 * Número de un contrato en los listados. Si es un contrato migrado con número de formato antiguo
 * ("11 de 2015"), ese es el principal y debajo dice «Número anterior al sistema»; si no, solo el
 * número del sistema ("6.1-17.13/023"). Solo lectura.
 */
@Component({
  selector: 'app-numero-contrato',
  template: `
    <span class="numero-contrato" [class.numero-contrato--heredado]="esHeredado()">{{ principal() }}</span>
    @if (esHeredado()) {
      <span class="nota-heredado">{{ nota }}</span>
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .numero-contrato {
      display: block;
    }

    // Los números antiguos pueden ser largos (hasta 60 caracteres): pasan a otra línea en lugar de
    // desbordar; una palabra solo se parte si no cabe sola.
    .numero-contrato--heredado {
      white-space: normal;
      overflow-wrap: break-word;
      line-height: 21px;
    }

    .nota-heredado {
      display: block;
      font-size: 12px;
      line-height: 18px;
      color: var(--vri-texto-secundario);
    }
  `,
})
export class NumeroContratoComponent {
  /** Número del contrato que devuelve la API (`numero`). */
  readonly numero = input.required<string>();
  /** `numeroHeredado` de la API; null o ausente si el número lo asignó el sistema. */
  readonly numeroHeredado = input<string | null | undefined>(null);

  protected readonly nota = NOTA_NUMERO_HEREDADO;
  protected readonly esHeredado = computed(() => !!this.numeroHeredado());
  protected readonly principal = computed(() => this.numeroHeredado() || this.numero());
}
