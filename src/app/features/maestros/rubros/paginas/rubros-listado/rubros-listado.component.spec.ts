import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { Rubro } from '../../modelos/rubro';
import { ESPERA_BUSQUEDA_MS, RubrosListadoComponent } from './rubros-listado.component';

function rubro(id: number, codigo: string, nombre: string, activo = true): Rubro {
  return {
    id,
    codigo,
    nombre,
    etiqueta: `${codigo} - ${nombre}`,
    activo,
    codigoEditable: true,
    creadoEn: null,
    actualizadoEn: null,
  };
}

function pagina(contenido: Rubro[], numero = 0, total = contenido.length, tamanio = 10): PaginaRespuesta<Rubro> {
  const totalPaginas = Math.ceil(total / tamanio);
  return {
    contenido,
    pagina: numero,
    tamanio,
    totalElementos: total,
    totalPaginas,
    primera: numero === 0,
    ultima: numero >= totalPaginas - 1,
  };
}

describe('RubrosListadoComponent', () => {
  const url = `${environment.apiUrl}/rubros`;
  let fixture: ComponentFixture<RubrosListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const codigos = () => [...elemento.querySelectorAll('tbody td.codigo')].map((c) => c.textContent!.trim());
  const pendiente = (): TestRequest => http.expectOne((r) => r.url === url);
  const esperarBusqueda = () => new Promise((r) => setTimeout(r, ESPERA_BUSQUEDA_MS + 50));

  async function iniciar(respuesta: PaginaRespuesta<Rubro>): Promise<void> {
    fixture = TestBed.createComponent(RubrosListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    const inicial = pendiente();
    expect(inicial.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=10`);
    inicial.flush(respuesta);
    await fixture.whenStable();
  }

  async function escribir(selector: string, valor: string, evento = 'input'): Promise<void> {
    const campo = elemento.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(evento));
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [RubrosListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra la página del servidor en el orden que llega', async () => {
    await iniciar(pagina([rubro(1, '1031', 'Uno'), rubro(2, '1027008', 'Dos')], 0, 25));
    expect(codigos()).toEqual(['1031', '1027008']);
    expect(elemento.textContent).toContain('Mostrando 1 a 10 de 25 rubros');
  });

  it('espera a que el usuario deje de escribir y busca desde la primera página', async () => {
    await iniciar(pagina([rubro(1, '1031', 'Uno')], 0, 25));

    await escribir('#buscar-rubro', '10');
    await escribir('#buscar-rubro', '1052');
    http.expectNone((r) => r.url === url);

    await esperarBusqueda();
    await fixture.whenStable();
    const busqueda = pendiente();
    expect(busqueda.request.params.get('texto')).toBe('1052');
    expect(busqueda.request.params.get('pagina')).toBe('0');
    busqueda.flush(pagina([rubro(5, '1052002', 'Museo de Historia Natural')]));
    await fixture.whenStable();
    expect(codigos()).toEqual(['1052002']);
  });

  it('pide la página elegida y filtra por estado', async () => {
    await iniciar(pagina([rubro(1, '1031', 'Uno')], 0, 25));

    [...elemento.querySelectorAll<HTMLButtonElement>('.pagination button')]
      .find((b) => b.textContent!.trim() === 'Página 2')!
      .click();
    await fixture.whenStable();
    const segunda = pendiente();
    expect(segunda.request.params.get('pagina')).toBe('1');
    segunda.flush(pagina([rubro(11, '1040', 'Once')], 1, 25));
    await fixture.whenStable();

    await escribir('#estado-rubro', 'inactivos', 'change');
    const filtrada = pendiente();
    expect(filtrada.request.params.get('activo')).toBe('false');
    expect(filtrada.request.params.get('pagina')).toBe('0');
    filtrada.flush(pagina([]));
    await fixture.whenStable();
    expect(elemento.querySelector('.sin-resultados')!.textContent).toContain('No hay rubros que coincidan');
  });

  it('descarta la respuesta de una búsqueda anterior que llega tarde', async () => {
    await iniciar(pagina([rubro(1, '1031', 'Uno')], 0, 25));

    await escribir('#estado-rubro', 'activos', 'change');
    const vieja = pendiente();
    await escribir('#estado-rubro', 'inactivos', 'change');
    expect(vieja.cancelled).toBe(true);
    pendiente().flush(pagina([rubro(9, '9011141', 'Inactivo', false)]));
    await fixture.whenStable();
    expect(codigos()).toEqual(['9011141']);
  });

  it('inactiva con el interruptor y lo devuelve si el backend falla', async () => {
    await iniciar(pagina([rubro(1, '1052002', 'Museo de Historia Natural')]));
    const interruptor = elemento.querySelector<HTMLInputElement>('tbody [role="switch"]')!;
    expect(interruptor.getAttribute('aria-label')).toBe('Rubro activo: 1052002 - Museo de Historia Natural');

    interruptor.click();
    http.expectOne(`${url}/1/estado?activo=false`).flush(rubro(1, '1052002', 'Museo de Historia Natural', false));
    await fixture.whenStable();
    expect(interruptor.checked).toBe(false);
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Rubro inactivado');

    interruptor.click();
    http.expectOne(`${url}/1/estado?activo=true`).flush(null, { status: 500, statusText: 'Error' });
    await fixture.whenStable();
    expect(interruptor.checked).toBe(false);
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('No se pudo activar el rubro');
  });

  it('muestra el error de carga y permite reintentar', async () => {
    fixture = TestBed.createComponent(RubrosListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    pendiente().flush(null, { status: 0, statusText: 'Unknown Error' });
    await fixture.whenStable();
    expect(elemento.querySelector('[role="alert"]')!.textContent).toContain('No se pudo conectar con el servidor');

    elemento.querySelector<HTMLButtonElement>('.btn-secundario')!.click();
    await fixture.whenStable();
    pendiente().flush(pagina([rubro(1, '1031', 'Uno')]));
    await fixture.whenStable();
    expect(elemento.querySelector('[role="alert"]')).toBeNull();
    expect(codigos()).toEqual(['1031']);
  });
});
