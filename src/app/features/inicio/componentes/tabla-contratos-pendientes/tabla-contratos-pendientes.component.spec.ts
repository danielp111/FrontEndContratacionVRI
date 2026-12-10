import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { environment } from '@env/environment';
import { fila } from '@features/contratos/datos-prueba';
import { ContratoFila } from '@features/contratos/modelos/contrato';

import {
  ConsultaPendientes,
  TablaContratosPendientesComponent,
} from './tabla-contratos-pendientes.component';

describe('TablaContratosPendientesComponent', () => {
  const url = `${environment.apiUrl}/contratos`;
  let fixture: ComponentFixture<TablaContratosPendientesComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  function pagina(
    contenido: ContratoFila[],
    total = contenido.length,
  ): PaginaRespuesta<ContratoFila> {
    return {
      contenido,
      pagina: 0,
      tamanio: 10,
      totalElementos: total,
      totalPaginas: 1,
      primera: true,
      ultima: true,
    };
  }

  function esperarBusqueda(): TestRequest {
    return http.expectOne((r) => r.url === url);
  }

  async function crear(
    consulta: ConsultaPendientes,
    entradas: Record<string, unknown> = {},
  ): Promise<void> {
    fixture = TestBed.createComponent(TablaContratosPendientesComponent);
    fixture.componentRef.setInput('consulta', consulta);
    fixture.componentRef.setInput('descripcion', 'Contratos con observaciones pendientes');
    for (const [nombre, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nombre, valor);
    }
    elemento = fixture.nativeElement;
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TablaContratosPendientesComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sin tipo pide todos los contratos con pendientes (al abogado le llegan solo los suyos)', async () => {
    await crear({}, { columnaAbogado: false });
    const peticion = esperarBusqueda();
    expect(peticion.request.params.get('conObservaciones')).toBe('true');
    expect(peticion.request.params.has('tipoContratoId')).toBe(false);
    peticion.flush(pagina([fila(7, '6.1-17.13/024', { observacionesPendientes: 3 })]));
    await fixture.whenStable();

    const encabezados = [...elemento.querySelectorAll('th')].map((th) => th.textContent!.trim());
    expect(encabezados).toEqual(['Número', 'Contratista', 'Estado', 'Pendientes']);
    expect(elemento.querySelector('tbody .cifra')!.textContent!.trim()).toBe('3');
  });

  it('con tipo lo envía y muestra la columna del abogado', async () => {
    await crear({ tipoContratoId: 2 });
    const peticion = esperarBusqueda();
    expect(peticion.request.params.get('tipoContratoId')).toBe('2');
    peticion.flush(pagina([fila(7, '6.1-17.13/024', { observacionesPendientes: 1 })]));
    await fixture.whenStable();
    expect([...elemento.querySelectorAll('th')].map((th) => th.textContent!.trim())).toContain(
      'Abogado',
    );
  });

  it('una consulta nueva vuelve a pedir desde la primera página', async () => {
    await crear({ tipoContratoId: 1 });
    esperarBusqueda().flush(pagina([fila(7, '6.1-17.13/024')]));
    fixture.componentRef.setInput('consulta', { tipoContratoId: 1 });
    await fixture.whenStable();
    const otra = esperarBusqueda();
    expect(otra.request.params.get('pagina')).toBe('0');
    otra.flush(pagina([]));
  });

  it('muestra los textos de vacío que recibe', async () => {
    await crear(
      {},
      { tituloVacio: 'No tiene observaciones por resolver', textoVacio: 'Todas están resueltas.' },
    );
    esperarBusqueda().flush(pagina([]));
    await fixture.whenStable();
    expect(elemento.querySelector('.vri-alerta--exito')!.textContent).toContain(
      'No tiene observaciones por resolver',
    );
    expect(elemento.querySelector('.vri-alerta--exito')!.textContent).toContain(
      'Todas están resueltas.',
    );
  });

  it('el clic normal emite el contrato; con Ctrl lo deja al navegador', async () => {
    await crear({});
    esperarBusqueda().flush(pagina([fila(7, '6.1-17.13/024', { observacionesPendientes: 2 })]));
    await fixture.whenStable();
    const abiertos: number[] = [];
    fixture.componentInstance.abrir.subscribe((c) => abiertos.push(c.id));
    const enlace = elemento.querySelector<HTMLAnchorElement>('tbody a')!;
    expect(enlace.getAttribute('href')).toBe('/contratos/7');

    const normal = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    enlace.dispatchEvent(normal);
    expect(normal.defaultPrevented).toBe(true);
    expect(abiertos).toEqual([7]);

    const conCtrl = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      ctrlKey: true,
    });
    // jsdom no abre pestañas: se cancela aparte después de comprobar que la tabla no lo hizo.
    enlace.addEventListener(
      'click',
      (e) => {
        expect(e.defaultPrevented).toBe(false);
        e.preventDefault();
      },
      { once: true },
    );
    enlace.dispatchEvent(conCtrl);
    expect(abiertos).toEqual([7]);
  });
});
