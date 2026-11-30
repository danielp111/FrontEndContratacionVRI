import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { Catalogo } from '../../modelos/catalogo';
import { CatalogoFormularioComponent } from './catalogo-formulario.component';

const ASEGURADORA: Catalogo = {
  id: 7,
  codigo: 'ASEGURADORA',
  nombre: 'Aseguradora',
  descripcion: 'Compañías de seguros',
  activo: true,
  creadoEn: '2026-11-27T08:00:00',
  actualizadoEn: null,
};

describe('CatalogoFormularioComponent', () => {
  const url = `${environment.apiUrl}/catalogos`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement | HTMLTextAreaElement>(id)!;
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
            { path: 'catalogos/listas', children: [] },
            { path: 'catalogos/listas/nuevo', component: CatalogoFormularioComponent },
            { path: 'catalogos/listas/:codigo/editar', component: CatalogoFormularioComponent },
            { path: 'catalogos/listas/:codigo', children: [] },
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

  it('valida obligatorios y formato del código antes de enviar', async () => {
    await harness.navigateByUrl('/catalogos/listas/nuevo');
    await enviar();
    expect(error('#codigo-catalogo-error')).toBe('Escriba el código de la lista.');
    expect(error('#nombre-catalogo-error')).toBe('Escriba el nombre de la lista.');

    await escribir('#codigo-catalogo', '1_TIPO');
    expect(error('#codigo-catalogo-error')).toContain('Empiece con una letra');
    http.expectNone(url);
  });

  it('crea la lista con el código en mayúsculas y abre sus opciones', async () => {
    await harness.navigateByUrl('/catalogos/listas/nuevo');
    expect(raiz().textContent).toContain('Una lista nueva no aparece sola en los formularios');
    await escribir('#codigo-catalogo', ' tipo_garantia ');
    await escribir('#nombre-catalogo', 'Tipo de garantía');
    await enviar();

    const peticion = http.expectOne(url);
    expect(peticion.request.body).toEqual({ codigo: 'TIPO_GARANTIA', nombre: 'Tipo de garantía', descripcion: null });
    peticion.flush({ ...ASEGURADORA, codigo: 'TIPO_GARANTIA', nombre: 'Tipo de garantía' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/listas/TIPO_GARANTIA');
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Lista creada');
  });

  it('muestra el código repetido (409) junto al campo', async () => {
    await harness.navigateByUrl('/catalogos/listas/nuevo');
    await escribir('#codigo-catalogo', 'ASEGURADORA');
    await escribir('#nombre-catalogo', 'Otra');
    await enviar();
    http.expectOne(url).flush(
      { codigoError: 'GC-0003', mensaje: 'Ya existe el catálogo ASEGURADORA', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await harness.fixture.whenStable();
    expect(error('#codigo-catalogo-error')).toBe('Ya existe el catálogo ASEGURADORA');
  });

  it('al editar, el código queda fijo y solo envía nombre y descripción', async () => {
    await harness.navigateByUrl('/catalogos/listas/ASEGURADORA/editar');
    http.expectOne(`${url}/ASEGURADORA`).flush(ASEGURADORA);
    await harness.fixture.whenStable();
    expect(campo('#codigo-catalogo').disabled).toBe(true);
    expect(campo('#codigo-catalogo').value).toBe('ASEGURADORA');

    await escribir('#descripcion-catalogo', '   ');
    await enviar();
    const peticion = http.expectOne(`${url}/ASEGURADORA`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ nombre: 'Aseguradora', descripcion: null });
    peticion.flush(ASEGURADORA);
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/listas/ASEGURADORA');
  });
});
