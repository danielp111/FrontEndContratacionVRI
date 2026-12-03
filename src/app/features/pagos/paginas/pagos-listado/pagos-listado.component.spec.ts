import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '@env/environment';
import { fila } from '@features/contratos/datos-prueba';
import { pagina } from '@features/terceros/paginas/datos-prueba';

import { PagosListadoComponent } from './pagos-listado.component';

describe('PagosListadoComponent', () => {
  const url = `${environment.apiUrl}/contratos`;
  let fixture: ComponentFixture<PagosListadoComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [PagosListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PagosListadoComponent);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('lista por defecto los contratos en ejecución con su saldo y cambia de estado', async () => {
    http
      .expectOne((r) => r.url === url && r.params.get('estado') === 'EN_EJECUCION')
      .flush(pagina([fila(1, '6.1-17.13/023', { estado: 'EN_EJECUCION', saldo: 23800000 })], 1, 10));
    await fixture.whenStable();
    const elemento: HTMLElement = fixture.nativeElement;
    expect(elemento.querySelector('tbody tr')!.textContent).toContain('$23.800.000');

    const estado = elemento.querySelector<HTMLSelectElement>('#estado-pagos')!;
    estado.value = 'TERMINADO';
    estado.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    http.expectOne((r) => r.url === url && r.params.get('estado') === 'TERMINADO').flush(pagina([], 0, 10));
    await fixture.whenStable();
    expect(elemento.textContent).toContain('No hay contratos en estado «Terminado».');
  });
});
