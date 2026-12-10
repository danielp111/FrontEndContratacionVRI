import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { environment } from '@env/environment';
import { fila } from '@features/contratos/datos-prueba';
import { ContratoFila } from '@features/contratos/modelos/contrato';
import { PendientesPorTipo } from '@features/contratos/modelos/observacion';

import { ModalContratosPendientesComponent } from './modal-contratos-pendientes.component';

describe('ModalContratosPendientesComponent', () => {
  const url = `${environment.apiUrl}/contratos`;
  const OPS: PendientesPorTipo = {
    tipoContratoId: 1,
    tipoContratoNombre: 'Prestación de servicios',
    serieCodigo: '6.1-17.13',
    pendientes: 7,
    contratos: 2,
  };
  let fixture: ComponentFixture<ModalContratosPendientesComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  function pagina(
    contenido: ContratoFila[],
    total = contenido.length,
    numero = 0,
    tamanio = 10,
  ): PaginaRespuesta<ContratoFila> {
    return {
      contenido,
      pagina: numero,
      tamanio,
      totalElementos: total,
      totalPaginas: Math.ceil(total / tamanio),
      primera: numero === 0,
      ultima: (numero + 1) * tamanio >= total,
    };
  }

  function esperarBusqueda(): TestRequest {
    return http.expectOne((r) => r.url === url);
  }

  async function abrir(tipo: PendientesPorTipo = OPS): Promise<void> {
    fixture.componentInstance.abrir(tipo);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [ModalContratosPendientesComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ModalContratosPendientesComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('pide los contratos del tipo con observaciones pendientes y los muestra con su cantidad', async () => {
    await abrir();
    const peticion = esperarBusqueda();
    expect(peticion.request.params.get('tipoContratoId')).toBe('1');
    expect(peticion.request.params.get('conObservaciones')).toBe('true');
    expect(peticion.request.params.get('pagina')).toBe('0');
    expect(peticion.request.params.get('tamanio')).toBe('10');
    expect(elemento.textContent).toContain('Cargando los contratos');

    peticion.flush(
      pagina([
        fila(7, '6.1-17.13/024', {
          observacionesPendientes: 5,
          contratistaNombre: 'LUIS ALBERTO MUÑOZ',
        }),
        fila(3, '11 de 2015', {
          numeroHeredado: '11 de 2015',
          observacionesPendientes: 2,
          estado: 'EN_EJECUCION',
        }),
      ]),
    );
    await fixture.whenStable();

    expect(elemento.querySelector('.modal-title')!.textContent).toContain(
      'Prestación de servicios',
    );
    expect(
      elemento.querySelector('.encabezado__resumen')!.textContent!.replace(/\s+/g, ' ').trim(),
    ).toBe('7 observaciones pendientes en 2 contratos · Serie 6.1-17.13');
    const filas = [...elemento.querySelectorAll('tbody tr')];
    expect(filas.length).toBe(2);
    expect(filas[0].textContent).toContain('6.1-17.13/024');
    expect(filas[0].textContent).toContain('LUIS ALBERTO MUÑOZ');
    expect(filas[0].querySelector('.cifra')!.textContent!.trim()).toBe('5');
    expect(filas[1].textContent).toContain('Número anterior al sistema');
    expect(filas[1].querySelector('.vri-estado')!.textContent).toContain('En ejecución');
    const enlace = filas[0].querySelector('a')!;
    expect(enlace.getAttribute('href')).toBe('/contratos/7');
    expect(enlace.getAttribute('aria-label')).toBe(
      'Abrir el expediente del contrato 6.1-17.13/024',
    );
    // Con 10 o menos no hay paginador.
    expect(elemento.querySelector('app-paginador')).toBeNull();
  });

  it('pagina en el backend cuando hay más de 10', async () => {
    await abrir({ ...OPS, contratos: 12 });
    const filas = Array.from({ length: 10 }, (_, i) =>
      fila(i + 1, `6.1-17.13/${String(i + 1).padStart(3, '0')}`, { observacionesPendientes: 1 }),
    );
    esperarBusqueda().flush(pagina(filas, 12));
    await fixture.whenStable();
    expect(elemento.querySelector('app-paginador')).not.toBeNull();

    const siguiente = [
      ...elemento.querySelectorAll<HTMLButtonElement>('app-paginador button'),
    ].find((b) => b.textContent!.replace(/\s+/g, ' ').trim() === 'Página 2')!;
    siguiente.click();
    await fixture.whenStable();
    const segunda = esperarBusqueda();
    expect(segunda.request.params.get('pagina')).toBe('1');
    expect(segunda.request.params.get('conObservaciones')).toBe('true');
    segunda.flush(pagina([fila(11, '6.1-17.13/011'), fila(12, '6.1-17.13/012')], 12, 1));
    await fixture.whenStable();
    expect(elemento.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('si ya no quedan pendientes lo dice', async () => {
    await abrir();
    esperarBusqueda().flush(pagina([]));
    await fixture.whenStable();
    expect(elemento.textContent).toContain('Ya no hay contratos con observaciones pendientes');
    expect(elemento.querySelector('table')).toBeNull();
  });

  it('ante un error lo muestra y permite intentar de nuevo', async () => {
    await abrir();
    esperarBusqueda().flush(
      { codigoError: 'GC-0001', mensaje: 'Error del servidor', codigoHttp: 500 },
      { status: 500, statusText: 'Error' },
    );
    await fixture.whenStable();
    expect(elemento.querySelector('.vri-alerta--error')!.textContent).toContain(
      'Error del servidor',
    );

    [...elemento.querySelectorAll<HTMLButtonElement>('.modal-body button')]
      .find((b) => b.textContent!.includes('Intentar de nuevo'))!
      .click();
    await fixture.whenStable();
    esperarBusqueda().flush(pagina([fila(7, '6.1-17.13/024', { observacionesPendientes: 5 })]));
    await fixture.whenStable();
    expect(elemento.querySelectorAll('tbody tr').length).toBe(1);
  });

  it('al abrir otra tarjeta empieza de nuevo con su tipo', async () => {
    await abrir();
    esperarBusqueda().flush(pagina([fila(7, '6.1-17.13/024', { observacionesPendientes: 5 })]));
    await fixture.whenStable();

    await abrir({
      tipoContratoId: 2,
      tipoContratoNombre: 'Suministro',
      serieCodigo: '6.1-17.15',
      pendientes: 1,
      contratos: 1,
    });
    const peticion = esperarBusqueda();
    expect(peticion.request.params.get('tipoContratoId')).toBe('2');
    expect(
      elemento.querySelector('.encabezado__resumen')!.textContent!.replace(/\s+/g, ' ').trim(),
    ).toBe('1 observación pendiente en 1 contrato · Serie 6.1-17.15');
    peticion.flush(pagina([]));
  });

  it('el clic normal en un número cierra el modal antes de abrir el expediente', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await abrir();
    esperarBusqueda().flush(pagina([fila(7, '6.1-17.13/024', { observacionesPendientes: 5 })]));
    await fixture.whenStable();

    // Espera a que Bootstrap termine de mostrarlo (en jsdom, por temporizador).
    const modal = elemento.querySelector('.modal')!;
    await vi.waitFor(() => expect(modal.classList).toContain('show'));
    await new Promise((listo) => setTimeout(listo, 50));

    const enlace = elemento.querySelector<HTMLAnchorElement>('tbody a')!;
    expect(enlace.getAttribute('href')).toBe('/contratos/7');
    const evento = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    enlace.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBe(true);
    // No navega en el clic: espera a que el modal termine de cerrarse.
    expect(navegar).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(navegar).toHaveBeenCalledWith(['/contratos', 7]));
  });
});
