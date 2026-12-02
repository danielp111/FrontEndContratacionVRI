import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';
import { abogado } from '@features/abogados/paginas/datos-prueba';
import { PINO } from '@features/maestros/ordenadores-gasto/paginas/datos-prueba';

import { CAMPOS, CLASES, FUENTES, TIPOS_ANTICIPO, TIPOS_SEGUIMIENTO, contrato } from '../../../datos-prueba';
import { Contrato } from '../../../modelos/contrato';
import { ContratoExpedienteComponent } from './contrato-expediente.component';

describe('ContratoExpedienteComponent', () => {
  const api = environment.apiUrl;
  const url = `${api}/contratos/7`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = <T extends HTMLElement = HTMLInputElement>(id: string) => raiz().querySelector<T>(`#${id}`)!;
  const error = (id: string) => raiz().querySelector(`#${id}-error`)?.textContent!.trim() ?? '';
  const estable = () => harness.fixture.whenStable();
  const escribir = async (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    await estable();
  };
  /** Elige en un select con [ngValue] la opción cuyo texto contiene `texto`. */
  const elegir = async (id: string, texto: string) => {
    const select = campo<HTMLSelectElement>(id);
    const opcion = [...select.options].find((o) => o.textContent!.includes(texto))!;
    select.value = opcion.value;
    select.dispatchEvent(new Event('change'));
    await estable();
  };
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await estable();
  };

  async function abrir(datos: Contrato = contrato()): Promise<void> {
    await harness.navigateByUrl('/contratos/7');
    http.expectOne(url).flush(datos);
    http.expectOne(`${url}/seguimientos`).flush([]);
    http.expectOne(`${url}/observaciones/conteo`).flush({
      total: 1,
      pendientes: 1,
      porCampo: { OBJETO: { total: 1, pendientes: 1 } },
    });
    http.expectOne(`${api}/contratos/campos`).flush(CAMPOS);
    http.expectOne(`${api}/abogados`).flush([abogado(4, 'Ana', 'Pérez')]);
    http.expectOne(`${api}/clases-contrato`).flush(CLASES);
    http.expectOne(`${api}/catalogos/TIPO_SEGUIMIENTO/items`).flush(TIPOS_SEGUIMIENTO);
    http.expectOne(`${api}/catalogos/FUENTE_FINANCIACION/items`).flush(FUENTES);
    http.expectOne(`${api}/catalogos/TIPO_ANTICIPO/items`).flush(TIPOS_ANTICIPO);
    http.expectOne(`${api}/dependencias`).flush([{ id: 1, nombre: 'Vicerrectoría de Investigaciones', activo: true }]);
    http.expectOne(`${api}/ordenadores-gasto`).flush([PINO]);
    await estable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'contratos', children: [] },
            { path: 'contratos/:id', component: ContratoExpedienteComponent },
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

  it('muestra el número, el índice, lo que falta para suscribir y las observaciones pendientes', async () => {
    await abrir();
    expect(raiz().querySelector('h1')!.textContent).toContain('6.1-17.13/024');
    expect(raiz().querySelectorAll('.indice__enlace').length).toBe(7);
    expect(raiz().textContent).toContain('Para registrar la suscripción faltan');
    expect(raiz().textContent).toContain('contratista');
    // El botón del objeto muestra su observación pendiente.
    const boton = raiz().querySelector('app-boton-observaciones[campo="OBJETO"] button')!;
    expect(boton.getAttribute('aria-label')).toContain('1 pendiente');
  });

  it('el anticipo «No pactados» fija el valor en 0 y otra clase aparece solo con 30 OTROS', async () => {
    await abrir();
    await elegir('c-anticipo', 'NO PACTADOS');
    expect(campo('c-valor-anticipo').disabled).toBe(true);
    expect(campo('c-valor-anticipo').value).toBe('0');

    expect(campo('c-otra-clase')).toBeNull();
    await elegir('c-clase', '30 OTROS');
    expect(campo('c-otra-clase')).not.toBeNull();
  });

  it('con fecha de suscripción y datos incompletos no envía y marca los campos', async () => {
    await abrir();
    await escribir('c-suscripcion', '2026-02-01');
    await enviar();
    expect(error('c-contratista')).toBe('Es obligatorio para registrar la suscripción.');
    expect(raiz().querySelector('.error-general')!.textContent).toContain('Revise los campos marcados en naranja');
    http.expectNone((r) => r.method === 'PUT');
  });

  it('guarda con PUT el formulario completo y lo deja sin cambios', async () => {
    await abrir();
    await escribir('c-objeto', 'Apoyo profesional');
    await escribir('c-valor', '1000000');
    await escribir('c-iva', '190000');
    expect(campo('c-valor-inicial').value).toBe('$1.190.000');
    expect(raiz().textContent).toContain('Hay cambios sin guardar');
    await enviar();

    const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === url);
    expect(peticion.request.body).toMatchObject({
      responsableId: 4,
      objeto: 'Apoyo profesional',
      valorSinIva: 1000000,
      iva: 190000,
      fechaSuscripcion: null,
      presupuesto: { rubroId: null, valorAnticipo: null },
    });
    peticion.flush(contrato({ objeto: 'Apoyo profesional', valorSinIva: 1000000, iva: 190000, valorInicial: 1190000 }));
    await estable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Contrato guardado');
    expect(raiz().textContent).toContain('Sin cambios pendientes');
  });

  it('muestra junto al campo el error que devuelve el backend', async () => {
    await abrir(contrato({ contratistaId: 9, contratistaNombre: 'LUIS RUIZ', contratistaDocumento: '1061' }));
    await escribir('c-objeto', 'Otro objeto');
    await enviar();
    http
      .expectOne((r) => r.method === 'PUT')
      .flush(
        { codigoError: 'GC-0002', mensaje: 'El contratista LUIS RUIZ está inactivo', codigoHttp: 400 },
        { status: 400, statusText: 'Bad Request' },
      );
    await estable();
    expect(error('c-contratista')).toBe('El contratista LUIS RUIZ está inactivo');
  });

  it('abre las observaciones de un campo y agrega una', async () => {
    await abrir();
    raiz().querySelector<HTMLButtonElement>('app-boton-observaciones[campo="VALOR_SIN_IVA"] button')!.click();
    await estable();
    http.expectOne(`${url}/observaciones?campo=VALOR_SIN_IVA`).flush([]);
    await estable();
    expect(raiz().textContent).toContain('Este campo no tiene observaciones.');

    await escribir('observacion-texto', 'El valor no coincide con el CDP');
    raiz().querySelector('form.nueva')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await estable();
    const peticion = http.expectOne((r) => r.method === 'POST' && r.url === `${url}/observaciones`);
    expect(peticion.request.body).toEqual({ campo: 'VALOR_SIN_IVA', texto: 'El valor no coincide con el CDP' });
    peticion.flush({ id: 1, campo: 'VALOR_SIN_IVA', resuelta: false });
    await estable();
    http.expectOne(`${url}/observaciones?campo=VALOR_SIN_IVA`).flush([]);
    http.expectOne(`${url}/observaciones/conteo`).flush({ total: 2, pendientes: 2, porCampo: {} });
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Observación agregada');
  });

  it('anula el número con motivo y deja el contrato de solo lectura', async () => {
    await abrir();
    raiz().querySelector<HTMLButtonElement>('.cabecera__acciones .btn-terciario')!.click();
    await estable();
    await escribir('motivo-anulacion', 'El contratista desistió');
    raiz().querySelector<HTMLButtonElement>('#modal-anular .btn-primary')!.click();
    await estable();
    const peticion = http.expectOne(`${url}/anular`);
    expect(peticion.request.body).toEqual({ motivo: 'El contratista desistió' });
    peticion.flush(contrato({ estado: 'ANULADO', motivoAnulacion: 'El contratista desistió', fechaAnulacion: '2026-03-01' }));
    await estable();
    expect(campo<HTMLTextAreaElement>('c-objeto').disabled).toBe(true);
    expect(raiz().textContent).toContain('Número anulado el 01/03/2026');
    expect(raiz().querySelector('.barra-acciones')).toBeNull();
  });
});
