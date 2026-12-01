import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';
import { esperarPeticion } from '@shared/utilidades/pruebas';
import { pagina, resumen } from '@features/terceros/paginas/datos-prueba';

import { proyecto } from '../datos-prueba';
import { ProyectoFormularioComponent } from './proyecto-formulario.component';

describe('ProyectoFormularioComponent', () => {
  const url = `${environment.apiUrl}/proyectos`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = <T extends HTMLElement = HTMLInputElement>(id: string) => raiz().querySelector<T>(`#${id}`)!;
  const error = (id: string) => raiz().querySelector(`#${id}-error`)?.textContent!.trim() ?? '';
  const estable = () => harness.fixture.whenStable();
  const escribir = async (id: string, valor: string) => {
    const c = campo<HTMLInputElement | HTMLTextAreaElement>(id);
    c.value = valor;
    c.dispatchEvent(new Event('input'));
    await estable();
  };
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await estable();
  };

  async function abrir(ruta: string, rol: Rol = 'ADMIN'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    await harness.navigateByUrl(ruta);
    await estable();
  }

  async function elegirDirector(): Promise<void> {
    await escribir('proyecto-director', 'ana');
    (await esperarPeticion(http, (r) => r.url === `${environment.apiUrl}/terceros`)).flush(pagina([resumen(7, 'Ana Muñoz')]));
    await estable();
    raiz().querySelector<HTMLButtonElement>('.resultados__opcion')!.click();
    await estable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'proyectos', children: [] },
            { path: 'proyectos/nuevo', component: ProyectoFormularioComponent },
            { path: 'proyectos/:idProyecto/editar', component: ProyectoFormularioComponent },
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

  it('valida código, nombre, director y BPIN antes de enviar', async () => {
    await abrir('/proyectos/nuevo');
    await escribir('proyecto-codigo', '50.19');
    await escribir('proyecto-bpin', '2023-0001');
    await enviar();
    expect(error('proyecto-codigo')).toContain('solo dígitos');
    expect(error('proyecto-nombre')).toBe('Escriba el nombre del proyecto.');
    expect(error('proyecto-director')).toBe('Busque y elija al director del proyecto.');
    expect(error('proyecto-bpin')).toContain('solo dígitos');
    expect(document.activeElement?.id).toBe('proyecto-codigo');

    await escribir('proyecto-codigo', '3000000000');
    expect(error('proyecto-codigo')).toContain('entre 1 y 2147483647');
    http.expectNone(url);
  });

  it('el abogado crea el proyecto; el BPIN va sin espacios y el código repetido (409) se muestra junto al campo', async () => {
    await abrir('/proyectos/nuevo', 'ABOGADO');
    await escribir('proyecto-codigo', ' 5019 ');
    await escribir('proyecto-nombre', ' Agua potable ');
    await escribir('proyecto-bpin', '2023 0001 0012');
    expect(raiz().textContent).toContain('Se guardará como 202300010012');
    expect(raiz().querySelector('.vista-previa__etiqueta')!.textContent).toBe('5019 - Agua potable');
    await elegirDirector();

    await enviar();
    const repetido = http.expectOne(url);
    expect(repetido.request.body).toEqual({ idProyecto: 5019, nombre: 'Agua potable', directorTerceroId: 7, bpin: '202300010012' });
    repetido.flush(
      { codigoError: 'GC-0003', mensaje: 'Ya existe el proyecto con código 5019', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await estable();
    expect(error('proyecto-codigo')).toBe('Ya existe el proyecto con código 5019');

    await escribir('proyecto-codigo', '5021');
    await enviar();
    http.expectOne(url).flush(proyecto(5021, 'Agua potable'));
    await estable();
    expect(TestBed.inject(Router).url).toBe('/proyectos');
  });

  it('al editar fija el código y guarda con PUT sin enviar el código en el cuerpo', async () => {
    await abrir('/proyectos/5019/editar');
    http.expectOne(`${url}/5019`).flush(proyecto(5019, 'Agua potable', { bpin: '20230001' }));
    await estable();
    expect(campo('proyecto-codigo').disabled).toBe(true);
    expect(campo('proyecto-codigo').value).toBe('5019');
    expect(raiz().querySelector('.elegida')!.textContent).toContain('Ana Muñoz');

    await escribir('proyecto-bpin', '');
    await enviar();
    const peticion = http.expectOne(`${url}/5019`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ nombre: 'Agua potable', directorTerceroId: 7, bpin: null });
    peticion.flush(proyecto(5019, 'Agua potable'));
    await estable();
  });

  it('el abogado ve un proyecto existente, pero no lo puede editar', async () => {
    await abrir('/proyectos/5019/editar', 'ABOGADO');
    http.expectOne(`${url}/5019`).flush(proyecto(5019, 'Agua potable'));
    await estable();
    expect(raiz().querySelector('h1')!.textContent).toContain('Datos del proyecto');
    expect(campo<HTMLTextAreaElement>('proyecto-nombre').disabled).toBe(true);
    expect(raiz().querySelector('button[type="submit"]')).toBeNull();
  });

  it('el vicerrector no puede crear proyectos', async () => {
    await abrir('/proyectos/nuevo', 'VICERRECTOR');
    expect(raiz().textContent).toContain('Su rol no puede registrar proyectos');
    expect(raiz().querySelector('form')).toBeNull();
  });
});
