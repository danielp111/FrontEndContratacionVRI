import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';
import { PendientesPorTipo } from '@features/contratos/modelos/observacion';

import { InicioPaginaComponent } from './inicio-pagina.component';

describe('InicioPaginaComponent', () => {
  const url = `${environment.apiUrl}/contratos/observaciones-pendientes/por-tipo`;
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

  it('a los demás roles les muestra la bienvenida sin consultar las observaciones', async () => {
    await iniciar('ABOGADO');
    http.expectNone(url);
    expect(elemento.textContent).toContain('Aquí verá el resumen de sus contratos');
    expect(elemento.querySelector('h1')!.textContent).toBe('Inicio');
    expect(elemento.querySelector('.estado')).toBeNull();
  });
});
