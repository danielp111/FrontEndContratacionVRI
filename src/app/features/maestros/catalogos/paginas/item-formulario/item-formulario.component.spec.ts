import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { Catalogo, CatalogoItem } from '../../modelos/catalogo';
import { ItemFormularioComponent } from './item-formulario.component';

const TIPO_ID: Catalogo = {
  id: 1,
  codigo: 'TIPO_IDENTIFICACION',
  nombre: 'Tipo de identificación',
  descripcion: null,
  activo: true,
  creadoEn: null,
  actualizadoEn: null,
};

const CC: CatalogoItem = {
  id: 3,
  catalogo: 'TIPO_IDENTIFICACION',
  codigo: 'CC',
  codigoSireci: '3',
  nombre: 'CÉDULA DE CIUDADANÍA',
  etiqueta: '3 CÉDULA DE CIUDADANÍA',
  orden: 3,
  activo: true,
  creadoEn: '2026-11-27T08:00:00',
  actualizadoEn: null,
};

describe('ItemFormularioComponent', () => {
  const url = `${environment.apiUrl}/catalogos/TIPO_IDENTIFICACION`;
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

  async function abrirNuevo(): Promise<void> {
    await harness.navigateByUrl('/catalogos/listas/TIPO_IDENTIFICACION/items/nuevo');
    http.expectOne(url).flush(TIPO_ID);
    await harness.fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'catalogos/listas/:codigo', children: [] },
            { path: 'catalogos/listas/:codigo/items/nuevo', component: ItemFormularioComponent },
            { path: 'catalogos/listas/:codigo/items/:id/editar', component: ItemFormularioComponent },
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

  it('muestra la miga de pan con el nombre de la lista', async () => {
    await abrirNuevo();
    const miga = raiz().querySelector('nav[aria-label="Miga de pan"]')!;
    expect(miga.textContent).toContain('Tipo de identificación');
    expect(miga.querySelector('[aria-current="page"]')!.textContent).toContain('Nueva opción');
  });

  it('valida código, código SIRECI y orden antes de enviar', async () => {
    await abrirNuevo();
    await enviar();
    expect(error('#codigo-item-error')).toBe('Escriba el código de la opción.');
    expect(error('#nombre-item-error')).toBe('Escriba el nombre de la opción.');

    await escribir('#codigo-item', 'PAGO ANTICIPADO');
    await escribir('#sireci-item', '3 4');
    await escribir('#orden-item', '-1');
    expect(error('#codigo-item-error')).toContain('sin espacios');
    expect(error('#sireci-item-error')).toContain('sin espacios');
    expect(error('#orden-item-error')).toContain('entero de 0 en adelante');
    http.expectNone(`${url}/items`);
  });

  it('muestra la etiqueta en vista previa y crea la opción', async () => {
    await abrirNuevo();
    await escribir('#codigo-item', 'pa');
    await escribir('#sireci-item', '5');
    await escribir('#nombre-item', 'PASAPORTE');
    expect(raiz().querySelector('.vista-previa__etiqueta')!.textContent).toBe('5 PASAPORTE');
    await enviar();

    const peticion = http.expectOne(`${url}/items`);
    expect(peticion.request.body).toEqual({ codigo: 'PA', codigoSireci: '5', nombre: 'PASAPORTE', orden: null });
    peticion.flush({ ...CC, id: 9, codigo: 'PA', codigoSireci: '5', nombre: 'PASAPORTE', etiqueta: '5 PASAPORTE' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/listas/TIPO_IDENTIFICACION');
    expect(TestBed.inject(NotificacionService).actual()?.texto).toContain('5 PASAPORTE');
  });

  it('lleva el nombre repetido (409) al campo nombre', async () => {
    await abrirNuevo();
    await escribir('#codigo-item', 'CC2');
    await escribir('#nombre-item', 'cédula de ciudadanía');
    await enviar();
    http.expectOne(`${url}/items`).flush(
      {
        codigoError: 'GC-0003',
        mensaje: "Ya existe el ítem 'cédula de ciudadanía' en el catálogo TIPO_IDENTIFICACION",
        codigoHttp: 409,
      },
      { status: 409, statusText: 'Conflict' },
    );
    await harness.fixture.whenStable();
    expect(error('#nombre-item-error')).toContain('Ya existe el ítem');
    expect(error('#codigo-item-error')).toBe('');
  });

  it('al editar, el código queda fijo y no se envía', async () => {
    await harness.navigateByUrl('/catalogos/listas/TIPO_IDENTIFICACION/items/3/editar');
    http.expectOne(url).flush(TIPO_ID);
    http.expectOne(`${url}/items/3`).flush(CC);
    await harness.fixture.whenStable();
    expect(campo('#codigo-item').disabled).toBe(true);
    expect(campo('#orden-item').value).toBe('3');

    await escribir('#orden-item', '1');
    await enviar();
    const peticion = http.expectOne(`${url}/items/3`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ codigoSireci: '3', nombre: 'CÉDULA DE CIUDADANÍA', orden: 1 });
    peticion.flush(CC);
    await harness.fixture.whenStable();
  });
});
