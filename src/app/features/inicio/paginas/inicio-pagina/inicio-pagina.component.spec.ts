import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';
import { fila } from '@features/contratos/datos-prueba';
import { PendientesPorTipo } from '@features/contratos/modelos/observacion';

import { InicioPaginaComponent } from './inicio-pagina.component';

describe('InicioPaginaComponent', () => {
  const url = `${environment.apiUrl}/contratos/observaciones-pendientes/por-tipo`;
  const busqueda = `${environment.apiUrl}/contratos`;
  const vacia = { contenido: [], pagina: 0, tamanio: 10, totalElementos: 0, totalPaginas: 0, primera: true, ultima: true };
  let fixture: ComponentFixture<InicioPaginaComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const PENDIENTES: PendientesPorTipo[] = [
    { tipoContratoId: 1, tipoContratoNombre: 'Prestación de servicios', serieCodigo: '6.1-17.13', pendientes: 7, contratos: 4 },
    { tipoContratoId: 2, tipoContratoNombre: 'Suministro', serieCodigo: '6.1-17.15', pendientes: 1, contratos: 1 },
  ];

  async function iniciar(rol: Rol = 'ADMIN'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    fixture = TestBed.createComponent(InicioPaginaComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [InicioPaginaComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('al administrador le explica el sistema y describe los siete estados en orden', async () => {
    await iniciar();
    http.expectOne(url).flush([]);
    await fixture.whenStable();

    // Sin el título "Inicio" visible ni el encabezado del propósito: abre con los beneficios.
    expect(elemento.querySelector('h1')!.classList).toContain('visually-hidden');
    expect(elemento.textContent).not.toContain('Para qué sirve');
    expect(elemento.querySelector('.proposito')!.textContent).toContain('Información confiable');
    expect(elemento.querySelector('.proposito')!.textContent).not.toMatch(/libro|excel|hoja de cálculo/i);
    const estados = [...elemento.querySelectorAll('.estado .vri-estado')].map((e) => e.textContent!.trim());
    expect(estados).toEqual(['En trámite', 'Suscrito', 'En ejecución', 'Suspendido', 'Terminado', 'Liquidado', 'Anulado']);
    expect(elemento.querySelector('.estado .vri-estado')!.className).toContain('vri-estado--en-tramite');
    expect(elemento.querySelectorAll('.estado')[0].textContent).toContain('un CDP y un código UNSPSC');
    expect(elemento.querySelectorAll('.estado')[3].textContent).toContain('solo admite otrosíes, cambios en sus suspensiones y observaciones');
    expect(elemento.querySelectorAll('.estado')[6].textContent).toContain('el número no se vuelve a usar');
  });

  it('muestra una tarjeta por tipo de contrato con sus observaciones pendientes y el total', async () => {
    await iniciar();
    http.expectOne(url).flush(PENDIENTES);
    await fixture.whenStable();

    const tarjetas = elemento.querySelectorAll('.pendiente');
    expect(tarjetas.length).toBe(2);
    expect(tarjetas[0].querySelector('.pendiente__cifra')!.textContent).toBe('7');
    expect(tarjetas[0].textContent).toContain('observaciones pendientes');
    expect(tarjetas[0].textContent).toContain('Prestación de servicios');
    expect(tarjetas[0].textContent).toContain('en 4 contratos');
    expect(tarjetas[1].textContent).toContain('observación pendiente');
    expect(tarjetas[1].textContent).toContain('en 1 contrato');
    expect(tarjetas[1].getAttribute('aria-label')).toBe('Suministro: 1 observación pendiente');
    expect(elemento.querySelector('.bloque__total')!.textContent).toContain('8 en total');
  });

  it('cada tarjeta tiene «Ver contratos», que abre el modal con los contratos de su tipo', async () => {
    await iniciar();
    http.expectOne(url).flush(PENDIENTES);
    await fixture.whenStable();

    const botones = [...elemento.querySelectorAll<HTMLButtonElement>('.pendiente__ver')];
    expect(botones.map((b) => b.textContent!.trim())).toEqual(['Ver contratos', 'Ver contratos']);
    expect(botones[0].getAttribute('aria-label')).toBe('Ver los 4 contratos de Prestación de servicios con observaciones pendientes');
    expect(botones[1].getAttribute('aria-label')).toBe('Ver el contrato de Suministro con observaciones pendientes');

    botones[1].click();
    await fixture.whenStable();
    const busqueda = http.expectOne((r) => r.url === `${environment.apiUrl}/contratos`);
    expect(busqueda.request.params.get('tipoContratoId')).toBe('2');
    expect(busqueda.request.params.get('conObservaciones')).toBe('true');
    busqueda.flush({ contenido: [], pagina: 0, tamanio: 10, totalElementos: 0, totalPaginas: 0, primera: true, ultima: true });
    await fixture.whenStable();
    expect(elemento.querySelector('#modal-contratos-pendientes .modal-title')!.textContent).toContain('Suministro');
  });

  it('sin pendientes lo dice, y ante un error permite intentar de nuevo', async () => {
    await iniciar();
    http.expectOne(url).flush({ codigoError: 'GC-0001', mensaje: 'Error del servidor', codigoHttp: 500 }, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(elemento.querySelector('.vri-alerta--error')!.textContent).toContain('Error del servidor');

    elemento.querySelector<HTMLButtonElement>('.bloque .btn-secundario')!.click();
    await fixture.whenStable();
    http.expectOne(url).flush([]);
    await fixture.whenStable();
    expect(elemento.textContent).toContain('No hay observaciones por resolver');
    expect(elemento.querySelector('.bloque__total')).toBeNull();
  });

  for (const rol of ['ABOGADO', 'VICERRECTOR'] as Rol[]) {
    it(`al rol ${rol} le muestra el propósito y los estados, sin consultar las observaciones`, async () => {
      await iniciar(rol);
      http.expectNone(url);
      expect(elemento.querySelector('h1')!.classList).toContain('visually-hidden');
      expect(elemento.querySelector('.proposito')!.textContent).toContain('Información confiable');
      expect(elemento.querySelectorAll('.estado').length).toBe(7);
      expect(elemento.querySelector('#titulo-observaciones')).toBeNull();
      expect(elemento.querySelector('app-modal-contratos-pendientes')).toBeNull();
      expect(elemento.textContent).not.toContain('Aquí verá el resumen de sus contratos');
      // El abogado pide sus contratos con pendientes (ver la prueba siguiente); el vicerrector, nada.
      if (rol === 'ABOGADO') {
        http.expectOne((r) => r.url === busqueda).flush(vacia);
      } else {
        expect(elemento.querySelector('#titulo-mis-observaciones')).toBeNull();
      }
    });
  }

  it('al abogado le muestra cuáles de sus contratos tienen observaciones pendientes y cuántas', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await iniciar('ABOGADO');
    const peticion = http.expectOne((r) => r.url === busqueda);
    expect(peticion.request.params.get('conObservaciones')).toBe('true');
    expect(peticion.request.params.has('tipoContratoId')).toBe(false);
    peticion.flush({
      ...vacia,
      contenido: [
        fila(7, '6.1-17.13/024', { observacionesPendientes: 3 }),
        fila(9, '6.1-17.13/031', { observacionesPendientes: 1 }),
      ],
      totalElementos: 2,
      totalPaginas: 1,
    });
    await fixture.whenStable();

    const seccion = elemento.querySelector('#titulo-mis-observaciones')!.closest('section')!;
    expect(seccion.querySelector('h2')!.textContent).toContain('Sus contratos con observaciones por resolver');
    const filas = [...seccion.querySelectorAll('tbody tr')];
    expect(filas.map((f) => f.querySelector('.cifra')!.textContent!.trim())).toEqual(['3', '1']);
    // Son todos suyos: sin columna de abogado.
    expect([...seccion.querySelectorAll('th')].map((th) => th.textContent!.trim())).not.toContain('Abogado');

    filas[1].querySelector<HTMLAnchorElement>('a')!.click();
    expect(navegar).toHaveBeenCalledWith(['/contratos', 9]);
  });

  it('al abogado sin pendientes se lo dice', async () => {
    await iniciar('ABOGADO');
    http.expectOne((r) => r.url === busqueda).flush(vacia);
    await fixture.whenStable();
    expect(elemento.textContent).toContain('No tiene observaciones por resolver');
  });
});
