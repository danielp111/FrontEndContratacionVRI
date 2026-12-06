import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';

import { filaSireci, periodoSireci } from '../../datos-prueba';
import { SireciDetalleComponent } from './sireci-detalle.component';

describe('SireciDetalleComponent', () => {
  const url = `${environment.apiUrl}/reportes-sireci/2026/11`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const estable = () => harness.fixture.whenStable();
  const numeros = () => [...raiz().querySelectorAll('tbody .numero-contrato')].map((n) => n.textContent!.trim());

  const FILAS = [
    filaSireci(1),
    filaSireci(2, {
      numeroContrato: 'AN25-6.1-17.13/412',
      vecesReportado: 12,
      vecesReportadoTexto: '12 DOCE VECES',
      contratista: { ...filaSireci(2).contratista, nombre: 'Luis Ruiz', cedulaRut: '1063333333' },
      supervisor: { ...filaSireci(2).interventor },
    }),
  ];

  async function abrir(rol: Rol = 'ADMIN', ruta = '/reportes/sireci/2026/11'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    await harness.navigateByUrl(ruta);
    await estable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'reportes/sireci/:anio/:mes', component: SireciDetalleComponent }], withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('muestra el mes, el resumen y las columnas principales de cada contrato', async () => {
    await abrir();
    http.expectOne(url).flush(periodoSireci({ anio: 2026, mes: 11 }, { contratos: 2, filas: FILAS }));
    await estable();

    expect(raiz().querySelector('h1')!.textContent).toContain('noviembre de 2026');
    expect(raiz().querySelector('.resumen')!.textContent).toContain('30/11/2026');
    expect(numeros()).toEqual(['6.1-17.13/001', 'AN25-6.1-17.13/412']);
    const segunda = raiz().querySelectorAll('tbody tr')[1];
    expect(segunda.textContent).toContain('Luis Ruiz');
    expect(segunda.textContent).toContain('1063333333-5');
    expect(segunda.querySelector('[aria-label="12 DOCE VECES"]')!.textContent).toBe('12');
    // Sin supervisor ni interventor: se avisa con texto.
    expect(segunda.querySelector('.aviso')!.textContent).toContain('Sin supervisor ni interventor');
    expect(raiz().querySelectorAll('tbody tr')[0].querySelector('.aviso')).toBeNull();
    // El administrador abre el contrato desde el número.
    expect(raiz().querySelector('tbody a.numero-contrato')!.getAttribute('href')).toBe('/contratos/101');
  });

  it('busca por número, contratista o documento sin tildes', async () => {
    await abrir();
    http.expectOne(url).flush(periodoSireci({ anio: 2026, mes: 11 }, { contratos: 2, filas: FILAS }));
    await estable();

    const buscar = raiz().querySelector<HTMLInputElement>('#buscar-fila')!;
    buscar.value = 'gomez';
    buscar.dispatchEvent(new Event('input'));
    await estable();
    expect(numeros()).toEqual(['6.1-17.13/001']);

    buscar.value = 'AN25';
    buscar.dispatchEvent(new Event('input'));
    await estable();
    expect(numeros()).toEqual(['AN25-6.1-17.13/412']);

    buscar.value = 'nadie';
    buscar.dispatchEvent(new Event('input'));
    await estable();
    expect(raiz().textContent).toContain('No hay contratos que coincidan');
  });

  it('el vicerrector ve el número sin enlace al expediente', async () => {
    await abrir('VICERRECTOR');
    http.expectOne(url).flush(periodoSireci({ anio: 2026, mes: 11 }, { contratos: 2, filas: FILAS }));
    await estable();
    expect(raiz().querySelector('tbody a.numero-contrato')).toBeNull();
    expect(numeros().length).toBe(2);
  });

  it('un mes sin generar dice qué pasó y no ofrece reintentar', async () => {
    await abrir();
    http
      .expectOne(url)
      .flush(
        { codigoError: 'GC-0003', mensaje: 'No hay reporte SIRECI generado para 2026-11', codigoHttp: 404 },
        { status: 404, statusText: 'Not Found' },
      );
    await estable();
    expect(raiz().textContent).toContain('No hay reporte SIRECI de noviembre de 2026');
    expect(raiz().textContent).not.toContain('Intentar de nuevo');
  });

  it('una dirección con un mes inválido no consulta al backend', async () => {
    await abrir('ADMIN', '/reportes/sireci/2026/13');
    http.expectNone(`${environment.apiUrl}/reportes-sireci/2026/13`);
    expect(raiz().textContent).toContain('No hay reporte SIRECI de ese mes');
  });
});
