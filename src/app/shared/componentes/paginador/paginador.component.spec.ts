import { TestBed } from '@angular/core/testing';

import { PaginadorComponent } from './paginador.component';

describe('PaginadorComponent', () => {
  function crear(pagina: number, total: number, tamanio = 10) {
    const fixture = TestBed.createComponent(PaginadorComponent);
    fixture.componentRef.setInput('pagina', pagina);
    fixture.componentRef.setInput('tamanio', tamanio);
    fixture.componentRef.setInput('totalElementos', total);
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    // Texto accesible de cada botón (sin el nombre del ícono, que es decorativo).
    const paginas = [...elemento.querySelectorAll('.pagination .page-link')].map((b) => {
      const oculto = b.querySelector('.visually-hidden')?.textContent ?? '';
      if (oculto === 'Página anterior') return '<';
      if (oculto === 'Página siguiente') return '>';
      return b.textContent!.replace('Página', '').trim();
    });
    return { fixture, elemento, paginas };
  }

  it('resume el rango y marca la página actual', () => {
    const { elemento } = crear(1, 55);
    expect(elemento.textContent).toContain('Mostrando 11 a 20 de 55 registros');
    expect(elemento.querySelector('[aria-current="page"]')!.textContent).toContain('2');
  });

  it('abrevia con puntos suspensivos cuando hay muchas páginas', () => {
    expect(crear(10, 200).paginas).toEqual(['<', '1', '…', '9', '10', '11', '12', '13', '…', '20', '>']);
  });

  it('no muestra la navegación si todo cabe en una página', () => {
    const { elemento } = crear(0, 7);
    expect(elemento.querySelector('.pagination')).toBeNull();
    expect(elemento.textContent).toContain('Mostrando 1 a 7 de 7 registros');
  });

  it('emite la página elegida y el nuevo tamaño', () => {
    const { fixture, elemento } = crear(0, 55);
    const paginas: number[] = [];
    const tamanios: number[] = [];
    fixture.componentInstance.paginaCambiada.subscribe((p) => paginas.push(p));
    fixture.componentInstance.tamanioCambiado.subscribe((t) => tamanios.push(t));

    elemento.querySelector<HTMLButtonElement>('.pagination li:last-child button')!.click();
    const selector = elemento.querySelector<HTMLSelectElement>('select')!;
    selector.value = '20';
    selector.dispatchEvent(new Event('change'));

    expect(paginas).toEqual([1]);
    expect(tamanios).toEqual([20]);
  });
});
