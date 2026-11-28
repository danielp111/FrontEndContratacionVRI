import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { Rubro } from '../../modelos/rubro';
import { RubroFormularioComponent } from './rubro-formulario.component';

const MUSEO: Rubro = {
  id: 4,
  codigo: '1052002',
  nombre: 'Museo de Historia Natural',
  etiqueta: '1052002 - Museo de Historia Natural',
  activo: true,
  codigoEditable: true,
  creadoEn: '2026-11-20T08:00:00',
  actualizadoEn: null,
};

describe('RubroFormularioComponent', () => {
  const url = `${environment.apiUrl}/rubros`;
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
  // El formulario del harness no está en el documento y jsdom no lo envía con un clic.
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await harness.fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'catalogos/rubros', children: [] },
            { path: 'catalogos/rubros/nuevo', component: RubroFormularioComponent },
            { path: 'catalogos/rubros/:id/editar', component: RubroFormularioComponent },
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

  it('valida antes de enviar: obligatorios y formato del código', async () => {
    await harness.navigateByUrl('/catalogos/rubros/nuevo');
    await enviar();
    expect(error('#codigo-rubro-error')).toBe('Escriba el código del rubro.');
    expect(error('#nombre-rubro-error')).toBe('Escriba el nombre del rubro.');

    await escribir('#codigo-rubro', '1052 002');
    expect(error('#codigo-rubro-error')).toContain('sin espacios');
    expect(campo('#codigo-rubro').getAttribute('aria-invalid')).toBe('true');
    http.expectNone(url);
  });

  it('muestra la vista previa de la etiqueta y crea el rubro', async () => {
    await harness.navigateByUrl('/catalogos/rubros/nuevo');
    await escribir('#codigo-rubro', ' 1052002 ');
    await escribir('#nombre-rubro', 'Museo de Historia Natural');
    expect(raiz().querySelector('.vista-previa__etiqueta')!.textContent).toBe('1052002 - Museo de Historia Natural');

    await enviar();
    const peticion = http.expectOne(url);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ codigo: '1052002', nombre: 'Museo de Historia Natural' });
    peticion.flush(MUSEO);
    await harness.fixture.whenStable();

    expect(TestBed.inject(NotificacionService).actual()?.texto).toBe(
      'Se creó el rubro 1052002 - Museo de Historia Natural.',
    );
    expect(TestBed.inject(Router).url).toBe('/catalogos/rubros');
  });

  it('pone el 409 del backend junto al código y lo quita al corregirlo', async () => {
    await harness.navigateByUrl('/catalogos/rubros/nuevo');
    await escribir('#codigo-rubro', '1052002');
    await escribir('#nombre-rubro', 'Otro');
    await enviar();

    http.expectOne(url).flush(
      { codigoError: 'GC-0002', mensaje: 'Ya existe el rubro con código 1052002', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await harness.fixture.whenStable();
    expect(error('#codigo-rubro-error')).toBe('Ya existe el rubro con código 1052002');
    expect(error('#nombre-rubro-error')).toBe('');

    await escribir('#codigo-rubro', '1052003');
    expect(error('#codigo-rubro-error')).toBe('');
  });

  it('pone los errores de validación del backend en su campo', async () => {
    await harness.navigateByUrl('/catalogos/rubros/nuevo');
    await escribir('#codigo-rubro', '1052002');
    await escribir('#nombre-rubro', 'Museo');
    await enviar();

    http.expectOne(url).flush(
      {
        codigoError: 'GC-0005',
        mensaje: 'Datos inválidos',
        codigoHttp: 400,
        errores: { nombre: 'El nombre admite máximo 300 caracteres' },
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await harness.fixture.whenStable();
    expect(error('#nombre-rubro-error')).toBe('El nombre admite máximo 300 caracteres');
  });

  it('con contratos, deja el código fijo y lo envía sin cambios al guardar', async () => {
    await harness.navigateByUrl('/catalogos/rubros/4/editar');
    http.expectOne(`${url}/4`).flush({ ...MUSEO, codigoEditable: false });
    await harness.fixture.whenStable();

    expect(campo('#codigo-rubro').disabled).toBe(true);
    expect(raiz().querySelector('#codigo-rubro-ayuda')!.textContent).toContain('ya hay contratos que usan este rubro');
    expect(raiz().textContent).toContain('Creado el 20/11/2026');

    await escribir('#nombre-rubro', 'Museo de Historia Natural de la Universidad');
    await enviar();
    const peticion = http.expectOne(`${url}/4`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({
      codigo: '1052002',
      nombre: 'Museo de Historia Natural de la Universidad',
    });
    peticion.flush({ ...MUSEO, nombre: 'Museo de Historia Natural de la Universidad', codigoEditable: false });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/rubros');
  });

  it('si el backend no deja cambiar el código (400), lo muestra junto al código', async () => {
    await harness.navigateByUrl('/catalogos/rubros/4/editar');
    http.expectOne(`${url}/4`).flush(MUSEO);
    await harness.fixture.whenStable();

    await escribir('#codigo-rubro', '1052009');
    await enviar();
    const mensaje = 'El código del rubro 1052002 no se puede cambiar: ya hay contratos que lo usan';
    http.expectOne(`${url}/4`).flush(
      { codigoError: 'GC-0004', mensaje, codigoHttp: 400 },
      { status: 400, statusText: 'Bad Request' },
    );
    await harness.fixture.whenStable();
    expect(error('#codigo-rubro-error')).toBe(mensaje);
    expect(TestBed.inject(NotificacionService).actual()).toBeNull();
  });

  it('avisa si el rubro no existe', async () => {
    await harness.navigateByUrl('/catalogos/rubros/999/editar');
    http.expectOne(`${url}/999`).flush(
      { codigoError: 'GC-0003', mensaje: 'No existe un rubro con id 999', codigoHttp: 404 },
      { status: 404, statusText: 'Not Found' },
    );
    await harness.fixture.whenStable();
    expect(raiz().querySelector('[role="alert"]')!.textContent).toContain('No existe un rubro con id 999');
    expect(raiz().querySelector('form')).toBeNull();
  });
});
