import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { environment } from '@env/environment';

import { cuenta } from '../datos-prueba';
import { UsuarioFormularioComponent } from './usuario-formulario.component';

describe('UsuarioFormularioComponent', () => {
  const url = `${environment.apiUrl}/usuarios`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(`#${id}`)!;
  const error = (id: string) => raiz().querySelector(`#${id}-error`)!.textContent!.trim();
  const estable = () => harness.fixture.whenStable();
  const escribir = async (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    await estable();
  };
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await estable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'usuarios', children: [] },
            { path: 'abogados/nuevo', children: [] },
            { path: 'usuarios/nuevo', component: UsuarioFormularioComponent },
            { path: 'usuarios/:id/editar', component: UsuarioFormularioComponent },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UsuarioActualService).establecer({ id: 1, nombre: 'Admin', correo: 'admin@unicauca.edu.co', rol: 'ADMIN', fotoUrl: null });
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('exige correo @unicauca.edu.co, nombre y rol', async () => {
    await harness.navigateByUrl('/usuarios/nuevo');
    await escribir('usuario-correo', 'ana@gmail.com');
    await enviar();
    expect(error('usuario-correo')).toContain('@unicauca.edu.co');
    expect(error('usuario-nombre')).toBe('Escriba el nombre de la persona.');
    expect(error('usuario-rol')).toBe('Elija el rol.');
    http.expectNone(url);
  });

  it('al crear una cuenta de abogado lleva a registrar sus datos de abogado', async () => {
    await harness.navigateByUrl('/usuarios/nuevo');
    await escribir('usuario-correo', ' Ana.Perez@Unicauca.edu.co ');
    await escribir('usuario-nombre', 'Ana Pérez');
    campo('usuario-rol-ABOGADO').click();
    await estable();
    await enviar();
    const peticion = http.expectOne(url);
    expect(peticion.request.body).toEqual({ correo: 'ana.perez@unicauca.edu.co', nombre: 'Ana Pérez', rol: 'ABOGADO' });
    peticion.flush(cuenta(7, 'Ana Pérez', 'ABOGADO'));
    await estable();
    expect(TestBed.inject(Router).url).toBe('/abogados/nuevo?usuario=7');
  });

  it('muestra el correo repetido (409) junto al campo', async () => {
    await harness.navigateByUrl('/usuarios/nuevo');
    await escribir('usuario-correo', 'ana@unicauca.edu.co');
    await escribir('usuario-nombre', 'Ana');
    campo('usuario-rol-VICERRECTOR').click();
    await enviar();
    http.expectOne(url).flush(
      { codigoError: 'GC-0003', mensaje: 'Ya existe un usuario con el correo ana@unicauca.edu.co', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await estable();
    expect(error('usuario-correo')).toBe('Ya existe un usuario con el correo ana@unicauca.edu.co');
  });

  it('fija el correo de quien ya ingresó y el rol de la propia cuenta', async () => {
    await harness.navigateByUrl('/usuarios/1/editar');
    http.expectOne(`${url}/1`).flush(cuenta(1, 'Admin', 'ADMIN', { vinculadoConGoogle: true }));
    await estable();
    expect(campo('usuario-correo').disabled).toBe(true);
    expect(campo('usuario-rol-ABOGADO').disabled).toBe(true);
    expect(raiz().textContent).toContain('No puede cambiar su propio rol');

    await escribir('usuario-nombre', 'Administración VRI');
    await enviar();
    const peticion = http.expectOne(`${url}/1`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ correo: 'admin@unicauca.edu.co', nombre: 'Administración VRI', rol: 'ADMIN' });
    peticion.flush(cuenta(1, 'Administración VRI', 'ADMIN'));
    await estable();
  });

  it('lleva al campo rol el error de quitar el rol a un abogado con datos (400)', async () => {
    await harness.navigateByUrl('/usuarios/2/editar');
    http.expectOne(`${url}/2`).flush(cuenta(2, 'Ana Pérez', 'ABOGADO'));
    await estable();
    campo('usuario-rol-VICERRECTOR').click();
    await enviar();
    http.expectOne(`${url}/2`).flush(
      {
        codigoError: 'GC-0002',
        mensaje: 'El usuario ana@unicauca.edu.co tiene datos de abogado asociados; no se le puede quitar el rol ABOGADO',
        codigoHttp: 400,
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await estable();
    expect(error('usuario-rol')).toContain('no se le puede quitar el rol ABOGADO');
  });
});
