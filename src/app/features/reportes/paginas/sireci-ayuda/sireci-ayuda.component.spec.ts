import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '@env/environment';

import { ACTUAL, ANTERIOR } from '../../datos-prueba';
import { ContratoVistaPrevia, VistaPreviaSireci, tituloPeriodo } from '../../modelos/reporte-sireci';
import { SireciAyudaComponent } from './sireci-ayuda.component';

const contrato = (cambios: Partial<ContratoVistaPrevia>): ContratoVistaPrevia => ({
  contratoId: 1,
  numero: '6.1-17.13/001',
  anio: ANTERIOR.anio,
  estado: 'EN_EJECUCION',
  contratista: 'Ana María Gómez López',
  formulario: 'F5_2',
  motivo: 'Suscrito y vivo en el mes',
  ...cambios,
});

function vistaPrevia(p: { anio: number; mes: number }): VistaPreviaSireci {
  return {
    anio: p.anio,
    mes: p.mes,
    fechaCorte: `${p.anio}-${String(p.mes).padStart(2, '0')}-${new Date(p.anio, p.mes, 0).getDate()}`,
    contratos: 2,
    convenios: 1,
    entran: [
      contrato({}),
      contrato({ contratoId: 2, numero: 'AN25-6.1-17.13/050', motivo: 'Suscrito y vivo en el mes; de la vigencia 2025: va con el prefijo AN25-' }),
      contrato({ contratoId: 3, numero: '6.1-18.1/001', formulario: 'F5_4', contratista: 'DIAN', estado: 'SUSCRITO' }),
    ],
    noEntran: [
      contrato({ contratoId: 4, numero: '6.1-17.13/002', estado: 'EN_TRAMITE', contratista: null, formulario: null, motivo: 'En trámite: aún no tiene fecha de suscripción' }),
      contrato({ contratoId: 5, numero: '6.1-17.13/003', estado: 'ANULADO', contratista: null, formulario: null, motivo: 'Anulado: el número no se usó y no se reporta' }),
    ],
  };
}

describe('SireciAyudaComponent', () => {
  const url = `${environment.apiUrl}/reportes-sireci`;
  const urlPrevia = (p: { anio: number; mes: number }) => `${url}/${p.anio}/${p.mes}/vista-previa`;
  let fixture: ComponentFixture<SireciAyudaComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const estable = () => fixture.whenStable();
  const filas = (tabla: string) => [...elemento.querySelectorAll(`.${tabla} tbody tr`)];
  const texto = (e: Element) => e.textContent!.replace(/\s+/g, ' ').trim();

  async function iniciar(): Promise<void> {
    fixture = TestBed.createComponent(SireciAyudaComponent);
    elemento = fixture.nativeElement;
    await estable();
  }

  async function elegirMes(p: { anio: number; mes: number }): Promise<void> {
    const mes = elemento.querySelector<HTMLSelectElement>('#previa-mes')!;
    mes.selectedIndex = p.mes - 1;
    mes.dispatchEvent(new Event('change'));
    const anio = elemento.querySelector<HTMLInputElement>('#previa-anio')!;
    anio.value = String(p.anio);
    anio.dispatchEvent(new Event('input'));
    elemento.querySelector('form.vista-previa__formulario')!.dispatchEvent(new Event('submit'));
    await estable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SireciAyudaComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('explica qué contratos entran y en qué formulario', async () => {
    await iniciar();
    http.expectOne(urlPrevia(ANTERIOR)).flush(vistaPrevia(ANTERIOR));
    await estable();
    const titulos = [...elemento.querySelectorAll('.texto h2')].map(texto);
    expect(titulos).toEqual([
      'Qué es el reporte',
      'Cuáles entran',
      'Cuáles no',
      'F5.2 o F5.4',
      'El estado del contrato en el reporte',
      'Otros detalles',
    ]);
    const estados = [...elemento.querySelectorAll('.tabla-estados tbody tr')].map((f) => texto(f.querySelector('td')!));
    expect(estados).toEqual(['En trámite', 'Suscrito', 'En ejecución', 'Suspendido', 'Terminado', 'Liquidado', 'Anulado']);
    expect(texto(elemento)).toContain('6.1-17.17');
  });

  it('abre con la vista previa del último mes terminado: resumen y las dos tablas', async () => {
    await iniciar();
    http.expectOne(urlPrevia(ANTERIOR)).flush(vistaPrevia(ANTERIOR));
    await estable();

    const resumen = texto(elemento.querySelector('.resumen')!);
    expect(resumen).toContain(tituloPeriodo(ANTERIOR.anio, ANTERIOR.mes));
    expect(resumen).toContain('entrarían 2 contratos (F5.2) y 1 convenio (F5.4); no entrarían 2');

    const entran = filas('tabla-entran');
    expect(entran.length).toBe(3);
    expect(entran[1].querySelector('.numero-contrato')!.getAttribute('href')).toBe('/contratos/2');
    expect(texto(entran[1])).toContain('AN25-6.1-17.13/050');
    expect(texto(entran[2])).toContain('F5.4');
    expect(texto(entran[2].querySelector('.vri-estado')!)).toBe('Suscrito');
    expect(entran[2].querySelector('.vri-estado')!.classList).toContain('vri-estado--suscrito');

    const noEntran = filas('tabla-no-entran');
    expect(noEntran.length).toBe(2);
    expect(texto(noEntran[0])).toContain('En trámite: aún no tiene fecha de suscripción');
    expect(texto(noEntran[1].querySelector('.vri-estado')!)).toBe('Anulado');
  });

  it('busca en el número, el contratista y el motivo, sin tildes', async () => {
    await iniciar();
    http.expectOne(urlPrevia(ANTERIOR)).flush(vistaPrevia(ANTERIOR));
    await estable();
    const buscar = elemento.querySelector<HTMLInputElement>('#previa-buscar')!;

    buscar.value = 'tramite';
    buscar.dispatchEvent(new Event('input'));
    await estable();
    expect(filas('tabla-no-entran').length).toBe(1);
    expect(texto(filas('tabla-entran')[0])).toBe('Ningún contrato que entra coincide con la búsqueda.');

    buscar.value = 'dian';
    buscar.dispatchEvent(new Event('input'));
    await estable();
    expect(filas('tabla-entran').length).toBe(1);
    expect(texto(filas('tabla-entran')[0])).toContain('6.1-18.1/001');
  });

  it('pagina cada tabla con 10, 20 o 50 filas y vuelve a la primera página al buscar', async () => {
    await iniciar();
    const previa = vistaPrevia(ANTERIOR);
    previa.noEntran = Array.from({ length: 25 }, (_, i) =>
      contrato({ contratoId: 100 + i, numero: `6.1-17.13/${String(100 + i)}`, estado: 'ANULADO', formulario: null, motivo: 'Anulado: el número no se usó y no se reporta' }),
    );
    http.expectOne(urlPrevia(ANTERIOR)).flush(previa);
    await estable();

    const paginador = () => elemento.querySelector('.paginador-no-entran')!;
    expect(filas('tabla-no-entran').length).toBe(10);
    expect(texto(paginador())).toContain('Mostrando 1 a 10 de 25 contratos');
    const opciones = [...paginador().querySelectorAll('select option')].map((o) => o.textContent!.trim());
    expect(opciones).toEqual(['10', '20', '50']);
    // La tabla de los que entran tiene su propio paginador, en una sola página.
    expect(texto(elemento.querySelector('.paginador-entran')!)).toContain('Mostrando 1 a 3 de 3 contratos');

    const tamanio = paginador().querySelector<HTMLSelectElement>('select')!;
    tamanio.value = '20';
    tamanio.dispatchEvent(new Event('change'));
    await estable();
    expect(filas('tabla-no-entran').length).toBe(20);

    paginador().querySelector<HTMLButtonElement>('.page-item:last-child button')!.click();
    await estable();
    expect(filas('tabla-no-entran').length).toBe(5);
    expect(texto(paginador())).toContain('Mostrando 21 a 25 de 25 contratos');

    const buscar = elemento.querySelector<HTMLInputElement>('#previa-buscar')!;
    buscar.value = 'anulado';
    buscar.dispatchEvent(new Event('input'));
    await estable();
    expect(texto(paginador())).toContain('Mostrando 1 a 20 de 25 contratos');
  });

  it('consulta el mes elegido y no pide un mes futuro', async () => {
    await iniciar();
    http.expectOne(urlPrevia(ANTERIOR)).flush(vistaPrevia(ANTERIOR));
    await estable();

    await elegirMes(ACTUAL);
    http.expectOne(urlPrevia(ACTUAL)).flush(vistaPrevia(ACTUAL));
    await estable();
    expect(texto(elemento.querySelector('.resumen')!)).toContain(tituloPeriodo(ACTUAL.anio, ACTUAL.mes));

    const siguiente = ACTUAL.mes === 12 ? { anio: ACTUAL.anio + 1, mes: 1 } : { anio: ACTUAL.anio, mes: ACTUAL.mes + 1 };
    await elegirMes(siguiente);
    http.expectNone(urlPrevia(siguiente));
    expect(texto(elemento.querySelector('.aviso-error')!)).toContain('aún no empieza');
  });

  it('muestra el error del servidor', async () => {
    await iniciar();
    http.expectOne(urlPrevia(ANTERIOR)).flush(
      { codigoError: 'GC-0001', mensaje: 'Error de prueba', codigoHttp: 500 },
      { status: 500, statusText: 'Error' },
    );
    await estable();
    expect(texto(elemento.querySelector('.vri-alerta--error')!)).toContain('No se pudo consultar la vista previa');
    expect(elemento.querySelector('.tabla-entran')).toBeNull();
  });
});
