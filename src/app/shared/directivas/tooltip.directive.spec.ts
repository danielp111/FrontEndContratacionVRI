import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { TooltipDirective } from './tooltip.directive';

@Component({
  imports: [TooltipDirective],
  template: `
    <button id="siempre" appTooltip="Editar">E</button>
    <span id="cortado" class="text-truncate" appTooltip="Nombre completo" [soloSiCortado]="true">Nombre…</span>
  `,
})
class AnfitrionComponent {}

/** jsdom no calcula diseño: se simula si el texto cabe o no. */
function simularAncho(elemento: HTMLElement, contenido: number, visible: number): void {
  Object.defineProperty(elemento, 'scrollWidth', { configurable: true, value: contenido });
  Object.defineProperty(elemento, 'clientWidth', { configurable: true, value: visible });
}

describe('TooltipDirective', () => {
  let raiz: HTMLElement;

  const tooltipVisible = () => document.querySelector('.tooltip .tooltip-inner')?.textContent ?? null;
  const enfocar = (elemento: HTMLElement) => elemento.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
  const salir = (elemento: HTMLElement) => elemento.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

  beforeEach(async () => {
    const fixture = TestBed.createComponent(AnfitrionComponent);
    raiz = fixture.nativeElement;
    document.body.appendChild(raiz);
    await fixture.whenStable();
  });

  afterEach(() => {
    raiz.remove();
    document.querySelectorAll('.tooltip').forEach((t) => t.remove());
  });

  it('se muestra con el foco del teclado', async () => {
    enfocar(raiz.querySelector<HTMLElement>('#siempre')!);
    await vi.waitFor(() => expect(tooltipVisible()).toBe('Editar'));
  });

  it('con soloSiCortado no aparece si el texto cabe', async () => {
    const texto = raiz.querySelector<HTMLElement>('#cortado')!;
    simularAncho(texto, 100, 200);
    enfocar(texto);
    await new Promise((r) => setTimeout(r, 50));
    expect(tooltipVisible()).toBeNull();
  });

  it('con soloSiCortado aparece con el texto completo si está cortado', async () => {
    const texto = raiz.querySelector<HTMLElement>('#cortado')!;
    simularAncho(texto, 400, 200);
    enfocar(texto);
    await vi.waitFor(() => expect(tooltipVisible()).toBe('Nombre completo'));
    salir(texto);
  });
});
