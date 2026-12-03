import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { OcupaFilaDirective } from './ocupa-fila.directive';

@Component({
  imports: [OcupaFilaDirective],
  template: `
    <table>
      <thead>
        <tr>
          <th>Número</th>
          <th>Contratista</th>
          <th style="display: none">Saldo</th>
          <th>Acciones</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td colspan="7" appOcupaFila>No hay resultados.</td>
        </tr>
      </tbody>
    </table>
  `,
})
class TablaPrueba {}

describe('OcupaFilaDirective', () => {
  it('ocupa solo las columnas visibles del encabezado y se ajusta al cambiar el tamaño', async () => {
    const fixture = TestBed.createComponent(TablaPrueba);
    await fixture.whenStable();
    const elemento: HTMLElement = fixture.nativeElement;
    const celda = elemento.querySelector('td')!;
    expect(celda.colSpan).toBe(3);

    elemento.querySelectorAll('th')[2].style.display = '';
    window.dispatchEvent(new Event('resize'));
    expect(celda.colSpan).toBe(4);
  });
});
