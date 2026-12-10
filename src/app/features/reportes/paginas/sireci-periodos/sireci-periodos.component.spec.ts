import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { ACTUAL, ANTEANTERIOR, ANTERIOR, periodoSireci } from '../../datos-prueba';
import { PeriodoSireci, textoPeriodo, tituloPeriodo } from '../../modelos/reporte-sireci';
import { SireciPeriodosComponent } from './sireci-periodos.component';

describe('SireciPeriodosComponent', () => {
  const url = `${environment.apiUrl}/reportes-sireci`;
  let fixture: ComponentFixture<SireciPeriodosComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const estable = () => fixture.whenStable();
  const texto = () => elemento.textContent!.replace(/\s+/g, ' ');
  const ayuda = () => elemento.querySelector('#sireci-periodo-ayuda')!.textContent!.replace(/\s+/g, ' ');
  const botonGenerar = () => elemento.querySelector<HTMLButtonElement>('.generar__boton')!;
  const notificacion = () => TestBed.inject(NotificacionService).actual();

  async function iniciar(periodos: PeriodoSireci[], rol: Rol = 'ADMIN'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    fixture = TestBed.createComponent(SireciPeriodosComponent);
    elemento = fixture.nativeElement;
    await estable();
    http.expectOne(url).flush(periodos);
    await estable();
  }

  async function elegirMes(p: { anio: number; mes: number }): Promise<void> {
    const mes = elemento.querySelector<HTMLSelectElement>('#sireci-mes')!;
    mes.selectedIndex = p.mes - 1;
    mes.dispatchEvent(new Event('change'));
    const anio = elemento.querySelector<HTMLInputElement>('#sireci-anio')!;
    anio.value = String(p.anio);
    anio.dispatchEvent(new Event('input'));
    await estable();
  }

  async function enviar(): Promise<void> {
    elemento.querySelector('form.generar__formulario')!.dispatchEvent(new Event('submit'));
    await estable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [SireciPeriodosComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista los meses generados con su corte, contratos, convenios y acciones', async () => {
    await iniciar([
      periodoSireci(ANTERIOR, { contratos: 128, convenios: 7 }),
      periodoSireci(ANTEANTERIOR, { contratos: 1 }),
    ]);
    expect([...elemento.querySelectorAll('thead th')].map((th) => th.textContent!.trim())).toContain('Convenios');
    expect(elemento.querySelector('.enlace-ayuda')!.getAttribute('href')).toBe('/ayuda');
    const filas = elemento.querySelectorAll('tbody tr');
    expect(filas.length).toBe(2);
    expect(filas[0].querySelector('.periodo')!.textContent).toBe(tituloPeriodo(ANTERIOR.anio, ANTERIOR.mes));
    expect(filas[0].querySelector('.periodo')!.getAttribute('href')).toBe(`/${ANTERIOR.anio}/${ANTERIOR.mes}`);
    const cifras = [...filas[0].querySelectorAll('.cifra')].map((c) => c.textContent!.trim());
    expect(cifras).toEqual(['128', '7']);
    expect(filas[0].textContent).toContain('Corte:');
    // Un botón de descarga por formulario, con el nombre visible.
    const descargas = [...filas[0].querySelectorAll<HTMLButtonElement>('.boton-descarga')];
    expect(descargas.map((b) => b.querySelector('span:last-child')!.textContent)).toEqual(['F5.2', 'F5.4']);
    expect(descargas.map((b) => b.getAttribute('aria-label'))).toEqual([
      `Descargar el Excel del F5.2 de ${textoPeriodo(ANTERIOR.anio, ANTERIOR.mes)}`,
      `Descargar el Excel del F5.4 de ${textoPeriodo(ANTERIOR.anio, ANTERIOR.mes)}`,
    ]);
  });

  it('propone el último mes terminado y, si ya está generado, pide confirmar antes de reemplazarlo', async () => {
    await iniciar([periodoSireci(ANTERIOR)]);
    expect(elemento.querySelector<HTMLSelectElement>('#sireci-mes')!.selectedIndex).toBe(ANTERIOR.mes - 1);
    expect(elemento.querySelector<HTMLInputElement>('#sireci-anio')!.value).toBe(String(ANTERIOR.anio));
    expect(botonGenerar().textContent).toContain('Volver a generar');
    expect(ayuda()).toContain('ya está generado');

    await enviar();
    http.expectNone((r) => r.method === 'POST');
    const modal = elemento.querySelector('#modal-regenerar-sireci')!;
    expect(modal.textContent).toContain(textoPeriodo(ANTERIOR.anio, ANTERIOR.mes));

    [...modal.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes('Volver a generar'))!.click();
    await estable();
    http.expectOne({ method: 'POST', url: `${url}/${ANTERIOR.anio}/${ANTERIOR.mes}` }).flush(periodoSireci(ANTERIOR, { advertencias: [] }));
    await estable();
    http.expectOne(url).flush([periodoSireci(ANTERIOR)]);
    await estable();
    expect(notificacion()?.titulo).toBe('Reporte SIRECI generado');
    expect(texto()).toContain('se generó sin avisos');
  });

  it('genera el mes en curso y muestra los avisos con el enlace al reporte', async () => {
    await iniciar([periodoSireci(ANTERIOR)]);
    await elegirMes(ACTUAL);
    expect(botonGenerar().textContent).toContain('Generar reporte');
    expect(ayuda()).toContain('aún no termina');

    await enviar();
    const peticion = http.expectOne({ method: 'POST', url: `${url}/${ACTUAL.anio}/${ACTUAL.mes}` });
    peticion.flush(
      periodoSireci(ACTUAL, {
        contratos: 3,
        convenios: 1,
        advertencias: ['El contrato 6.1-17.13/001 no tiene fecha de vencimiento del plazo: se reportó la sugerida'],
      }),
    );
    await estable();
    http.expectOne(url).flush([periodoSireci(ACTUAL, { contratos: 3 }), periodoSireci(ANTERIOR)]);
    await estable();

    expect(notificacion()?.texto).toBe(`${tituloPeriodo(ACTUAL.anio, ACTUAL.mes)}: 3 contratos (F5.2) y 1 convenio (F5.4).`);
    const aviso = elemento.querySelector('.vri-alerta--advertencia')!;
    expect(aviso.textContent).toContain('1 aviso');
    expect(aviso.textContent).toContain('no tiene fecha de vencimiento del plazo');
    expect(aviso.querySelector('a')!.getAttribute('href')).toBe(`/${ACTUAL.anio}/${ACTUAL.mes}`);
    expect(elemento.querySelectorAll('tbody tr').length).toBe(2);
  });

  it('no envía un mes anterior al último generado ni uno futuro', async () => {
    await iniciar([periodoSireci(ANTERIOR)]);
    await elegirMes(ANTEANTERIOR);
    expect(ayuda()).toContain(`Ya se generó ${textoPeriodo(ANTERIOR.anio, ANTERIOR.mes)}`);
    await enviar();

    await elegirMes({ anio: ACTUAL.anio + 1, mes: ACTUAL.mes });
    expect(ayuda()).toContain('aún no empieza');
    await enviar();
    http.expectNone((r) => r.method === 'POST');
  });

  it('sin contratos ni convenios en el mes avisa que no se generó', async () => {
    await iniciar([]);
    expect(ayuda()).toContain('Aún no se ha generado ningún mes');
    await enviar();
    http
      .expectOne({ method: 'POST', url: `${url}/${ANTERIOR.anio}/${ANTERIOR.mes}` })
      .flush(periodoSireci(ANTERIOR, { contratos: 0, convenios: 0, advertencias: [] }));
    await estable();
    http.expectOne(url).flush([]);
    await estable();
    expect(notificacion()?.titulo).toBe('Sin contratos ni convenios para reportar');
    expect(elemento.querySelector('.vri-alerta--exito')).toBeNull();
  });

  it('un mes solo con convenios sí se genera', async () => {
    await iniciar([]);
    await enviar();
    http
      .expectOne({ method: 'POST', url: `${url}/${ANTERIOR.anio}/${ANTERIOR.mes}` })
      .flush(periodoSireci(ANTERIOR, { contratos: 0, convenios: 2, advertencias: [] }));
    await estable();
    http.expectOne(url).flush([periodoSireci(ANTERIOR, { contratos: 0, convenios: 2 })]);
    await estable();
    expect(notificacion()?.titulo).toBe('Reporte SIRECI generado');
    expect(notificacion()?.texto).toContain('0 contratos (F5.2) y 2 convenios (F5.4)');
    expect(texto()).toContain('se generó sin avisos');
  });

  it('muestra el error del backend al generar', async () => {
    await iniciar([]);
    await enviar();
    http
      .expectOne((r) => r.method === 'POST')
      .flush(
        { codigoError: 'GC-0002', mensaje: 'No se puede generar el reporte SIRECI de 2027-01: es un periodo futuro', codigoHttp: 400 },
        { status: 400, statusText: 'Bad Request' },
      );
    await estable();
    expect(elemento.querySelector('.vri-alerta--error')!.textContent).toContain('es un periodo futuro');
  });

  it('descarga el Excel de cada formulario con su nombre', async () => {
    const crearUrl = vi.fn(() => 'blob:sireci');
    const liberarUrl = vi.fn();
    Object.assign(URL, { createObjectURL: crearUrl, revokeObjectURL: liberarUrl });
    const nombres: string[] = [];
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      nombres.push(this.download);
    });
    await iniciar([periodoSireci(ANTERIOR)]);
    const mes = String(ANTERIOR.mes).padStart(2, '0');

    const [f52, f54] = [...elemento.querySelectorAll<HTMLButtonElement>('tbody .boton-descarga')];
    f52.click();
    await estable();
    http.expectOne(`${url}/${ANTERIOR.anio}/${ANTERIOR.mes}/excel?formulario=F5_2`).flush(new Blob(['xlsx']));
    await estable();
    f54.click();
    await estable();
    http.expectOne(`${url}/${ANTERIOR.anio}/${ANTERIOR.mes}/excel?formulario=F5_4`).flush(new Blob(['xlsx']));
    await estable();

    expect(crearUrl).toHaveBeenCalledTimes(2);
    expect(nombres).toEqual([`SIRECI-F5.2-${ANTERIOR.anio}-${mes}.xlsx`, `SIRECI-F5.4-${ANTERIOR.anio}-${mes}.xlsx`]);
    clic.mockRestore();
  });

  it('el vicerrector consulta y descarga, pero no genera', async () => {
    await iniciar([], 'VICERRECTOR');
    expect(elemento.querySelector('.generar')).toBeNull();
    expect(texto()).toContain('Lo genera el administrador');
  });
});
