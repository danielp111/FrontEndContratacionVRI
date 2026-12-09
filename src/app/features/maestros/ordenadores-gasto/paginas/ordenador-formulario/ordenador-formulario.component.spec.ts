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

import { HURTADO, PINO, TOLEDO, periodo } from '../datos-prueba';
import { OrdenadorFormularioComponent } from './ordenador-formulario.component';

describe('OrdenadorFormularioComponent', () => {
  const url = `${environment.apiUrl}/ordenadores-gasto`;
  const urlTerceros = `${environment.apiUrl}/terceros`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(`#${id}`)!;
  const error = (id: string) => raiz().querySelector(`#${id}-error`)?.textContent!.trim() ?? '';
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

  async function abrir(ruta: string, rol: Rol = 'ADMIN'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    await harness.navigateByUrl(ruta);
    http.expectOne(url).flush([HURTADO, PINO, TOLEDO]);
  }

  async function elegirPersona(texto: string, id: number, nombre: string): Promise<void> {
    await escribir('ordenador-persona', texto);
    (await esperarPeticion(http, (r) => r.url === urlTerceros)).flush(pagina([resumen(id, nombre)]));
    await estable();
    raiz().querySelector<HTMLButtonElement>('.resultados__opcion')!.click();
    await estable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'catalogos/ordenadores-gasto', children: [] },
            { path: 'catalogos/ordenadores-gasto/nuevo', component: OrdenadorFormularioComponent },
            { path: 'catalogos/ordenadores-gasto/:id/editar', component: OrdenadorFormularioComponent },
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

  it('exige la fecha hasta', async () => {
    await abrir('/catalogos/ordenadores-gasto/nuevo');
    await estable();
    await escribir('ordenador-desde', '2026-06-01');
    await enviar();
    expect(error('ordenador-hasta')).toBe('Elija hasta qué fecha firma.');
    http.expectNone((r) => r.method === 'POST');
  });

  it('valida obligatorios, el acto de delegación y el orden de las fechas', async () => {
    await abrir('/catalogos/ordenadores-gasto/nuevo');
    await estable();
    expect(campo('ordenador-acto')).toBeNull();

    campo('ordenador-delegado').click();
    await estable();
    await escribir('ordenador-desde', '2026-06-01');
    await escribir('ordenador-hasta', '2026-01-01');
    await enviar();
    expect(error('ordenador-persona')).toBe('Busque y elija a la persona que firma.');
    expect(error('ordenador-cargo')).toBe('Escriba el cargo con el que firma.');
    expect(error('ordenador-acto')).toContain('resolución de delegación');
    expect(error('ordenador-hasta')).toBe('La fecha hasta no puede ser anterior a la fecha desde.');
    expect(document.activeElement?.id).toBe('ordenador-persona');
    http.expectNone((r) => r.method === 'POST');
  });

  it('sugiere los cargos existentes, muestra los otros periodos de la persona y crea el periodo', async () => {
    await abrir('/catalogos/ordenadores-gasto/nuevo');
    await estable();
    const sugerencias = [...raiz().querySelectorAll('#ordenador-cargos option')].map((o) => o.getAttribute('value'));
    expect(sugerencias).toEqual(['Rector', 'Vicerrector (E)', 'Vicerrector de Investigaciones']);

    await elegirPersona('pino', PINO.terceroId, PINO.nombre);
    expect(raiz().querySelector('.otros-periodos')!.textContent).toContain(
      'Vicerrector de Investigaciones: Desde el 01/01/2026 (abierto) · vigente',
    );

    await escribir('ordenador-cargo', ' Rector ');
    await escribir('ordenador-desde', '2027-01-01');
    await escribir('ordenador-hasta', '2027-12-31');
    await enviar();
    const peticion = http.expectOne(url);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({
      terceroId: PINO.terceroId,
      cargo: 'Rector',
      esDelegado: false,
      actoDelegacion: null,
      fechaDesde: '2027-01-01',
      fechaHasta: '2027-12-31',
    });
    peticion.flush(periodo(9, { nombre: PINO.nombre, cargo: 'Rector', fechaDesde: '2027-01-01' }));
    await estable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/ordenadores-gasto');
  });

  it('muestra el periodo que se cruza (409) junto a la fecha desde', async () => {
    await abrir('/catalogos/ordenadores-gasto/nuevo');
    await estable();
    await elegirPersona('pino', PINO.terceroId, PINO.nombre);
    await escribir('ordenador-cargo', 'Vicerrector de Investigaciones');
    await escribir('ordenador-desde', '2026-03-01');
    await escribir('ordenador-hasta', '2026-12-31');
    await enviar();
    http.expectOne(url).flush(
      { codigoError: 'GC-0003', mensaje: 'FRANCISCO JOSE PINO CORREA ya tiene un periodo activo que se cruza', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await estable();
    expect(error('ordenador-desde')).toContain('ya tiene un periodo activo que se cruza');
  });

  it('con contratos fija persona, cargo y fecha desde, pero deja cerrar el periodo', async () => {
    const conContratos = { ...PINO, datosEditables: false };
    await abrir(`/catalogos/ordenadores-gasto/${PINO.id}/editar`);
    http.expectOne(`${url}/${PINO.id}`).flush(conContratos);
    await estable();

    expect(raiz().textContent).toContain('Este periodo ya tiene contratos');
    expect(campo('ordenador-cargo').disabled).toBe(true);
    expect(campo('ordenador-desde').disabled).toBe(true);
    expect(raiz().querySelector('.elegida button')).toBeNull();
    expect(campo('ordenador-hasta').disabled).toBe(false);

    await escribir('ordenador-hasta', '2026-06-30');
    await enviar();
    const peticion = http.expectOne(`${url}/${PINO.id}`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({
      terceroId: PINO.terceroId,
      cargo: PINO.cargo,
      esDelegado: false,
      actoDelegacion: null,
      fechaDesde: '2026-01-01',
      fechaHasta: '2026-06-30',
    });
    peticion.flush({ ...conContratos, fechaHasta: '2026-06-30' });
    await estable();
  });

  it('al editar un periodo delegado llena el acto; para otros roles es de solo lectura', async () => {
    await abrir(`/catalogos/ordenadores-gasto/${TOLEDO.id}/editar`, 'VICERRECTOR');
    http.expectOne(`${url}/${TOLEDO.id}`).flush(TOLEDO);
    await estable();
    expect(campo('ordenador-acto').value).toBe('Resolución R-0123 del 15/01/2025');
    expect(campo('ordenador-acto').disabled).toBe(true);
    expect(campo('ordenador-hasta').value).toBe('2025-06-30');
    expect(raiz().querySelector('button[type="submit"]')).toBeNull();
  });
});
