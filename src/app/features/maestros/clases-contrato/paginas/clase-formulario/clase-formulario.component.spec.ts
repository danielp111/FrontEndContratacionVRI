import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { ClaseContrato } from '../../modelos/clase-contrato';
import { ClaseFormularioComponent } from './clase-formulario.component';

const OTROS: ClaseContrato = {
  id: 30,
  codigoSireci: 30,
  nombre: 'OTROS',
  ambito: 'CONTRATO',
  etiqueta: '30 OTROS',
  esOtros: true,
  activo: true,
  creadoEn: '2026-11-25T08:00:00',
  actualizadoEn: null,
};

describe('ClaseFormularioComponent', () => {
  const url = `${environment.apiUrl}/clases-contrato`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(id)!;
  const error = (id: string) => raiz().querySelector(id)!.textContent!.trim();
  const escribir = async (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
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
            { path: 'catalogos/clases-contrato', children: [] },
            { path: 'catalogos/clases-contrato/nueva', component: ClaseFormularioComponent },
            { path: 'catalogos/clases-contrato/:id/editar', component: ClaseFormularioComponent },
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

  it('valida ámbito, código y nombre antes de enviar', async () => {
    await harness.navigateByUrl('/catalogos/clases-contrato/nueva');
    await enviar();
    expect(error('#ambito-clase-error')).toBe('Elija si la clase es de contrato o de convenio.');
    expect(error('#codigo-clase-error')).toBe('Escriba el código SIRECI de la clase.');
    expect(error('#nombre-clase-error')).toContain('Escriba el nombre de la clase');

    await escribir('#codigo-clase', '0');
    expect(error('#codigo-clase-error')).toContain('mayor que 0');
    await escribir('#codigo-clase', '99999998');
    expect(error('#codigo-clase-error')).toContain('pertenece al reporte SIRECI');
    http.expectNone(url);
  });

  it('muestra la vista previa y crea la clase', async () => {
    await harness.navigateByUrl('/catalogos/clases-contrato/nueva');
    campo('#ambito-convenio').click();
    await escribir('#codigo-clase', '3');
    await escribir('#nombre-clase', ' CONVENIO MARCO ');
    expect(raiz().querySelector('.vista-previa__etiqueta')!.textContent).toBe('3 CONVENIO MARCO');
    await enviar();

    const peticion = http.expectOne(url);
    expect(peticion.request.body).toEqual({ ambito: 'CONVENIO', codigoSireci: 3, nombre: 'CONVENIO MARCO' });
    peticion.flush({ ...OTROS, id: 40, ambito: 'CONVENIO', codigoSireci: 3, nombre: 'CONVENIO MARCO', etiqueta: '3 CONVENIO MARCO', esOtros: false });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/clases-contrato');
    expect(TestBed.inject(NotificacionService).actual()?.texto).toBe('Se creó la clase de convenio 3 CONVENIO MARCO.');
  });

  it('muestra el código repetido en el ámbito (409) junto al código', async () => {
    await harness.navigateByUrl('/catalogos/clases-contrato/nueva');
    campo('#ambito-contrato').click();
    await escribir('#codigo-clase', '23');
    await escribir('#nombre-clase', 'OTRA');
    await enviar();
    http.expectOne(url).flush(
      { codigoError: 'GC-0003', mensaje: 'Ya existe la clase 23 en el ámbito CONTRATO', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await harness.fixture.whenStable();
    expect(error('#codigo-clase-error')).toBe('Ya existe la clase 23 en el ámbito CONTRATO');
  });

  it('al editar solo envía el nombre; código y ámbito quedan fijos', async () => {
    await harness.navigateByUrl('/catalogos/clases-contrato/30/editar');
    http.expectOne(`${url}/30`).flush(OTROS);
    await harness.fixture.whenStable();
    expect(campo('#codigo-clase').disabled).toBe(true);
    expect(campo('#ambito-contrato').disabled).toBe(true);
    expect(campo('#ambito-contrato').checked).toBe(true);
    expect(raiz().textContent).toContain('deben describir cuál es la otra clase');

    await escribir('#nombre-clase', 'OTROS CONTRATOS');
    await enviar();
    const peticion = http.expectOne(`${url}/30`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ nombre: 'OTROS CONTRATOS' });
    peticion.flush({ ...OTROS, nombre: 'OTROS CONTRATOS', etiqueta: '30 OTROS CONTRATOS' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/clases-contrato');
  });
});
