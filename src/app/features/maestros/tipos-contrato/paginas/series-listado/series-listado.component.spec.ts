import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { aniosRecientes } from '../../modelos/tipo-contrato';
import { CONVENIO_MARCO, OPS_SERIE, PRACTICAS, consecutivo, tipo } from '../datos-prueba';
import { SeriesListadoComponent } from './series-listado.component';

describe('SeriesListadoComponent', () => {
  const url = `${environment.apiUrl}/series-documentales`;
  const anio = aniosRecientes()[0];
  let fixture: ComponentFixture<SeriesListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const columna = (n: number) =>
    [...elemento.querySelectorAll(`tbody tr td:nth-child(${n})`)].map((c) => c.textContent!.replace(/\s+/g, ' ').trim());

  const texto = (selector: string) => [...elemento.querySelectorAll(selector)].map((c) => c.textContent!.trim());
  /** Último número de cada fila, o «Sin dato» (texto para lectores de pantalla). */
  const numeros = () => texto('tbody td.numero .ultimo');

  async function iniciar(consecutivos: 'ok' | 'error' = 'ok'): Promise<void> {
    fixture = TestBed.createComponent(SeriesListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(url).flush([OPS_SERIE, CONVENIO_MARCO, PRACTICAS]);
    http.expectOne(`${environment.apiUrl}/tipos-contrato`).flush([
      tipo(5, 'Aprendizaje', PRACTICAS),
      tipo(1, 'OPS', OPS_SERIE),
      tipo(2, 'Pasantía', PRACTICAS),
    ]);
    const peticion = http.expectOne(`${url}/consecutivos/${anio}`);
    if (consecutivos === 'ok') {
      peticion.flush([consecutivo(OPS_SERIE, anio, 108), consecutivo(PRACTICAS, anio, 1), consecutivo(CONVENIO_MARCO, anio, 0)]);
    } else {
      peticion.flush(null, { status: 404, statusText: 'Not Found' });
    }
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SeriesListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('ordena por TRD y muestra los tipos que usan cada serie y su último número del año', async () => {
    await iniciar();
    expect(texto('.codigo-serie')).toEqual(['6.1-17.3', '6.1-17.13', '6.1-18.3']);
    expect(columna(2)).toEqual(['Aprendizaje, Pasantía', 'OPS', 'Sin tipos']);
    expect(numeros()).toEqual(['1', '108', '0']);
    expect(columna(1)[2]).toContain('Convenio');
  });

  it('al cambiar de año vuelve a pedir los consecutivos de todas las series', async () => {
    await iniciar();
    const selector = elemento.querySelector<HTMLSelectElement>('#anio-serie')!;
    selector.selectedIndex = 1;
    selector.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    http.expectOne(`${url}/consecutivos/${anio - 1}`).flush([consecutivo(OPS_SERIE, anio - 1, 412)]);
    await fixture.whenStable();
    expect(elemento.querySelector('thead')!.textContent).toContain(`Último número ${anio - 1}`);
    expect(numeros()).toEqual(['Sin dato', '412', 'Sin dato']);
  });

  it('si los consecutivos fallan, muestra la tabla igual y avisa', async () => {
    await iniciar('error');
    expect(elemento.querySelectorAll('tbody tr').length).toBe(3);
    expect(elemento.querySelector('.vri-alerta--advertencia')!.textContent).toContain(`No se pudieron consultar los números de ${anio}`);
  });

  it('al inactivar una serie con tipos advierte cuáles dejan de ofrecerse', async () => {
    await iniciar();
    elemento.querySelector<HTMLInputElement>('tbody tr:first-child [role="switch"]')!.click();
    http.expectOne(`${url}/3/estado?activo=false`).flush({ ...PRACTICAS, activo: false });
    await fixture.whenStable();
    const aviso = TestBed.inject(NotificacionService).actual();
    expect(aviso?.tipo).toBe('advertencia');
    expect(aviso?.texto).toContain('Aprendizaje, Pasantía dejan de ofrecerse');
  });

  it('muestra 10 series por página; cambiar el año no cambia la página', async () => {
    const series = Array.from({ length: 12 }, (_, i) => ({ ...OPS_SERIE, id: i + 1, codigo: `6.1-17.${i + 1}` }));
    fixture = TestBed.createComponent(SeriesListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(url).flush(series);
    http.expectOne(`${environment.apiUrl}/tipos-contrato`).flush([]);
    http.expectOne(`${url}/consecutivos/${anio}`).flush([]);
    await fixture.whenStable();
    expect(texto('.codigo-serie').length).toBe(10);
    expect(elemento.querySelector('.paginador__resumen')!.textContent).toContain('de 12 series documentales');

    elemento.querySelector<HTMLButtonElement>('.pagination li:last-child button')!.click();
    await fixture.whenStable();
    expect(texto('.codigo-serie')).toEqual(['6.1-17.11', '6.1-17.12']);

    const selector = elemento.querySelector<HTMLSelectElement>('#anio-serie')!;
    selector.value = selector.options[1].value;
    selector.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    http.expectOne(`${url}/consecutivos/${anio - 1}`).flush([]);
    await fixture.whenStable();
    expect(texto('.codigo-serie')).toEqual(['6.1-17.11', '6.1-17.12']);
  });
});
