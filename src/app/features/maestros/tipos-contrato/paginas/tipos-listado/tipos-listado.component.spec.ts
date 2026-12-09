import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { CONVENIO_MARCO, OPS_SERIE, PRACTICAS, serie, tipo } from '../datos-prueba';
import { TiposListadoComponent } from './tipos-listado.component';

describe('TiposListadoComponent', () => {
  const url = `${environment.apiUrl}/tipos-contrato`;
  let fixture: ComponentFixture<TiposListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const nombres = () => [...elemento.querySelectorAll('tbody .nombre')].map((c) => c.textContent!.trim());

  async function iniciar(): Promise<void> {
    const consignacion = serie(9, '6.1-17.8', false);
    fixture = TestBed.createComponent(TiposListadoComponent);
    elemento = fixture.nativeElement;
    http.expectOne(url).flush([
      tipo(4, 'Consignación', consignacion),
      tipo(20, 'Convenio marco', CONVENIO_MARCO),
      tipo(1, 'OPS', OPS_SERIE),
      tipo(2, 'Pasantía', PRACTICAS, false),
    ]);
    http.expectOne(`${environment.apiUrl}/series-documentales`).flush([OPS_SERIE, PRACTICAS, CONVENIO_MARCO, consignacion]);
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TiposListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra cada tipo con su serie, marca los convenios y avisa si la serie está inactiva', async () => {
    await iniciar();
    expect(nombres()).toEqual(['Consignación', 'Convenio marco', 'OPS', 'Pasantía']);
    const filas = elemento.querySelectorAll('tbody tr');
    expect(filas[0].textContent).toContain('No se ofrece: su serie está inactiva');
    expect(filas[1].textContent).toContain('6.1-18.3');
    expect(filas[1].textContent).toContain('Convenio');
    expect(filas[2].textContent).not.toContain('serie está inactiva');
  });

  it('busca por nombre sin tildes o por código de serie, y filtra por estado', async () => {
    await iniciar();
    const buscar = elemento.querySelector<HTMLInputElement>('#buscar-tipo')!;
    buscar.value = 'consignacion';
    buscar.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(nombres()).toEqual(['Consignación']);

    buscar.value = '6.1-17.3';
    buscar.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(nombres()).toEqual(['Pasantía']);

    buscar.value = '';
    buscar.dispatchEvent(new Event('input'));
    const estado = elemento.querySelector<HTMLSelectElement>('#estado-tipo')!;
    estado.value = 'inactivos';
    estado.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(nombres()).toEqual(['Pasantía']);
  });

  it('activa con el interruptor y lo devuelve si el backend falla', async () => {
    await iniciar();
    const interruptor = elemento.querySelectorAll<HTMLInputElement>('tbody [role="switch"]')[3];
    interruptor.click();
    http.expectOne(`${url}/2/estado?activo=true`).flush(tipo(2, 'Pasantía', PRACTICAS, true));
    await fixture.whenStable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Tipo de contrato activado');

    interruptor.click();
    http.expectOne(`${url}/2/estado?activo=false`).flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(interruptor.checked).toBe(true);
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('No se pudo inactivar el tipo de contrato');
  });

  it('muestra 10 tipos por página y al buscar vuelve a la primera', async () => {
    fixture = TestBed.createComponent(TiposListadoComponent);
    elemento = fixture.nativeElement;
    http.expectOne(url).flush(Array.from({ length: 12 }, (_, i) => tipo(i + 1, `Tipo ${String(i + 1).padStart(2, '0')}`, OPS_SERIE)));
    http.expectOne(`${environment.apiUrl}/series-documentales`).flush([OPS_SERIE]);
    await fixture.whenStable();
    expect(nombres().length).toBe(10);
    expect(elemento.querySelector('.paginador__resumen')!.textContent).toContain('Mostrando 1 a 10 de 12 tipos de contrato');

    elemento.querySelector<HTMLButtonElement>('.pagination li:last-child button')!.click();
    await fixture.whenStable();
    expect(nombres()).toEqual(['Tipo 11', 'Tipo 12']);

    const buscar = elemento.querySelector<HTMLInputElement>('#buscar-tipo')!;
    buscar.value = 'tipo';
    buscar.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(nombres()[0]).toBe('Tipo 01');
  });
});
