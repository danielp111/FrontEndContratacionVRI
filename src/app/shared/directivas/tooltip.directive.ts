import { DestroyRef, Directive, ElementRef, afterNextRender, effect, inject, input } from '@angular/core';
import { Tooltip } from 'bootstrap';

/**
 * Tooltip de Bootstrap (radio de 8 px según docs/DISENO.md): `<button appTooltip="Editar">`.
 * Aparece con el puntero y con el foco del teclado. No reemplaza el nombre accesible:
 * un botón de solo ícono sigue necesitando su `aria-label`.
 *
 * Con `[soloSiCortado]="true"` solo aparece si el texto del elemento está cortado con "…", en una
 * línea (`.text-truncate`) o en varias (`line-clamp`), para mostrar el valor completo sin repetir
 * los que caben.
 */
@Directive({ selector: '[appTooltip]' })
export class TooltipDirective {
  readonly appTooltip = input.required<string>();
  readonly posicionTooltip = input<'top' | 'bottom' | 'left' | 'right'>('top');
  readonly soloSiCortado = input(false);

  private tooltip?: Tooltip;

  constructor() {
    const elemento = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      this.tooltip = new Tooltip(elemento, {
        title: this.appTooltip(),
        placement: this.posicionTooltip(),
        trigger: 'hover focus',
        // Sin animación: si el elemento se destruye mientras el tooltip aparece (p. ej. al hacer
        // clic en "Editar" y navegar), Bootstrap no deja una transición pendiente sobre un tooltip
        // ya liberado, que lanzaba "Cannot convert undefined or null to object".
        animation: false,
      });

      // Bootstrap permite cancelar la apertura desde el evento show.
      const alMostrar = (evento: Event) => {
        const cortado =
          elemento.scrollWidth > elemento.clientWidth || elemento.scrollHeight > elemento.clientHeight;
        if (this.soloSiCortado() && !cortado) {
          evento.preventDefault();
        }
      };
      elemento.addEventListener('show.bs.tooltip', alMostrar);

      destroyRef.onDestroy(() => {
        elemento.removeEventListener('show.bs.tooltip', alMostrar);
        this.tooltip?.hide();
        this.tooltip?.dispose();
        this.tooltip = undefined;
      });
    });

    // Si cambia el texto, se actualiza el tooltip ya creado.
    effect(() => {
      const texto = this.appTooltip();
      this.tooltip?.setContent({ '.tooltip-inner': texto });
    });
  }
}
