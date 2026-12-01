import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { environment } from '@env/environment';

import { aniosRecientes } from '../../modelos/tipo-contrato';
import { OPS_SERIE, PRACTICAS, consecutivo, serie, tipo } from '../datos-prueba';
import { SerieFormularioComponent } from './serie-formulario.component';

describe('SerieFormularioComponent', () => {
  const url = `${environment.apiUrl}/series-documentales`;
  const anio = aniosRecientes()[0];
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(id)!;
  const error = () => raiz().querySelector('#codigo-serie-error')!.textContent!.trim();
  const escribir = async (valor: string) => {
    campo('#codigo-serie').value = valor;
    campo('#codigo-serie').dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await harness.fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'catalogos/series-documentales', children: [] },
            { path: 'catalogos/series-documentales/nueva', component: SerieFormularioComponent },
            { path: 'catalogos/series-documentales/:id/editar', component: SerieFormularioComponent },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('valida el formato TRD y calcula si es de convenio', async () => {
    await harness.navigateByUrl('/catalogos/series-documentales/nueva');
    await enviar();
    expect(error()).toBe('Escriba el código de la serie.');

    await escribir('6.1 17.13');
    expect(error()).toContain('formato de la TRD');
    expect(campo('#convenio-serie').value).toBe('No');

    await escribir('6.1-18.4');
    expect(error()).toBe('');
    expect(campo('#convenio-serie').value).toBe('Sí');
    expect(campo('#convenio-serie').readOnly).toBe(true);
    http.expectNone(url);
  });

  it('crea la serie y muestra el código repetido (409) junto al campo', async () => {
    await harness.navigateByUrl('/catalogos/series-documentales/nueva');
    await escribir(' 6.1-17.13 ');
    await enviar();
    const repetida = http.expectOne(url);
    expect(repetida.request.body).toEqual({ codigo: '6.1-17.13' });
    repetida.flush(
      { codigoError: 'GC-0003', mensaje: 'Ya existe la serie documental 6.1-17.13', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await harness.fixture.whenStable();
    expect(error()).toBe('Ya existe la serie documental 6.1-17.13');

    await escribir('6.1-17.18');
    await enviar();
    http.expectOne(url).flush(serie(16, '6.1-17.18'));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/series-documentales');
  });

  it('al editar muestra los tipos que la usan, su consecutivo por año y fija el código si ya emitió números', async () => {
    await harness.navigateByUrl('/catalogos/series-documentales/3/editar');
    http.expectOne(`${url}/3`).flush({ ...PRACTICAS, codigoEditable: false });
    http.expectOne(`${environment.apiUrl}/tipos-contrato`).flush([
      tipo(5, 'Aprendizaje', PRACTICAS),
      tipo(1, 'OPS', OPS_SERIE),
      tipo(2, 'Pasantía', PRACTICAS),
    ]);
    await harness.fixture.whenStable();
    http.expectOne(`${url}/3/consecutivos/${anio}`).flush(consecutivo(PRACTICAS, anio, 1));
    await harness.fixture.whenStable();

    const texto = raiz().textContent!.replace(/\s+/g, ' ');
    expect(campo('#codigo-serie').disabled).toBe(true);
    expect(texto).toContain('la serie ya emitió números');
    expect(texto).toContain('Tipos que la usan: Aprendizaje, Pasantía');
    expect(texto).toContain('Último número emitido: 1. El siguiente será 6.1-17.3/002');
    expect(raiz().querySelector('button[type="submit"]')).toBeNull();

    const selector = raiz().querySelector<HTMLSelectElement>('#anio-consecutivo')!;
    selector.selectedIndex = 1;
    selector.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
    http.expectOne(`${url}/3/consecutivos/${anio - 1}`).flush(consecutivo(PRACTICAS, anio - 1, 0));
    await harness.fixture.whenStable();
    expect(raiz().textContent!.replace(/\s+/g, ' ')).toContain(`Aún no hay números en ${anio - 1}. El primero será 6.1-17.3/001`);
  });
});
