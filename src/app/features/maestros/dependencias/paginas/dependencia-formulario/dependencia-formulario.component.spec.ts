import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { environment } from '@env/environment';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

import { DependenciaFormularioComponent } from './dependencia-formulario.component';

describe('DependenciaFormularioComponent', () => {
  const url = `${environment.apiUrl}/dependencias`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const campo = () => harness.routeNativeElement!.querySelector<HTMLInputElement>('#nombre-dependencia')!;
  const error = () => harness.routeNativeElement!.querySelector('#nombre-dependencia-error')!.textContent!.trim();
  // El formulario del harness no está conectado al documento y jsdom no lo envía con un clic:
  // se dispara el evento submit, que es lo que hace el botón en el navegador.
  const enviar = async () => {
    harness.routeNativeElement!.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await harness.fixture.whenStable();
  };
  const escribir = async (valor: string) => {
    campo().value = valor;
    campo().dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'catalogos/dependencias', children: [] },
            { path: 'catalogos/dependencias/nueva', component: DependenciaFormularioComponent },
            { path: 'catalogos/dependencias/:id/editar', component: DependenciaFormularioComponent },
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

  it('no envía un nombre vacío y lo explica junto al campo', async () => {
    await harness.navigateByUrl('/catalogos/dependencias/nueva');
    await escribir('   ');
    await enviar();

    expect(error()).toBe('Escriba el nombre de la dependencia.');
    expect(campo().classList).toContain('is-invalid');
    expect(campo().getAttribute('aria-invalid')).toBe('true');
    http.expectNone(url);
  });

  it('crea, avisa y vuelve al listado', async () => {
    await harness.navigateByUrl('/catalogos/dependencias/nueva');
    await escribir('  Rectoría ');
    await enviar();

    const peticion = http.expectOne(url);
    expect(peticion.request.body).toEqual({ nombre: 'Rectoría' });
    peticion.flush({ id: 9, nombre: 'Rectoría', activo: true, creadoEn: null, actualizadoEn: null });
    await harness.fixture.whenStable();

    expect(TestBed.inject(NotificacionService).actual()?.texto).toBe('Se creó la dependencia Rectoría.');
    expect(TestBed.inject(Router).url).toBe('/catalogos/dependencias');
  });

  it('muestra el 409 del backend junto al campo', async () => {
    await harness.navigateByUrl('/catalogos/dependencias/nueva');
    await escribir('rectoría');
    await enviar();

    http.expectOne(url).flush(
      { codigoError: 'GC-0002', mensaje: 'Ya existe la dependencia rectoría', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await harness.fixture.whenStable();

    expect(error()).toBe('Ya existe la dependencia rectoría');
    expect(TestBed.inject(Router).url).toBe('/catalogos/dependencias/nueva');
  });

  it('carga la dependencia al editar y guarda con PUT', async () => {
    await harness.navigateByUrl('/catalogos/dependencias/4/editar');
    http.expectOne(`${url}/4`).flush({
      id: 4,
      nombre: 'Secretaría General',
      activo: false,
      creadoEn: '2026-11-20T08:00:00',
      actualizadoEn: '2026-11-27T17:36:00',
    });
    await harness.fixture.whenStable();

    expect(campo().value).toBe('Secretaría General');
    expect(harness.routeNativeElement!.textContent).toContain('Creada el 20/11/2026');
    expect(harness.routeNativeElement!.querySelector('.vri-estado')!.textContent!.trim()).toBe('Inactiva');

    await escribir('Secretaría General de la Universidad');
    await enviar();
    const peticion = http.expectOne(`${url}/4`);
    expect(peticion.request.method).toBe('PUT');
    peticion.flush({ id: 4, nombre: 'Secretaría General de la Universidad', activo: false, creadoEn: null, actualizadoEn: null });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/dependencias');
  });

  it('avisa si la dependencia no existe', async () => {
    await harness.navigateByUrl('/catalogos/dependencias/999/editar');
    http.expectOne(`${url}/999`).flush(
      { codigoError: 'GC-0003', mensaje: 'No existe una dependencia con id 999', codigoHttp: 404 },
      { status: 404, statusText: 'Not Found' },
    );
    await harness.fixture.whenStable();

    expect(harness.routeNativeElement!.querySelector('[role="alert"]')!.textContent).toContain(
      'No existe una dependencia con id 999',
    );
    expect(harness.routeNativeElement!.querySelector('form')).toBeNull();
  });
});
