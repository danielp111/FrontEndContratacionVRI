import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';
import { abogado } from '@features/abogados/paginas/datos-prueba';
import { PINO } from '@features/maestros/ordenadores-gasto/paginas/datos-prueba';

import {
  CAMPOS,
  CLASES,
  FUENTES,
  TIPOS_ANTICIPO,
  TIPOS_SEGUIMIENTO,
  USUARIO_ABOGADO,
  USUARIO_ADMIN,
  contrato,
} from '../../datos-prueba';
import { Contrato } from '../../modelos/contrato';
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
    // Por defecto, el administrador; las pruebas del abogado cambian la sesión antes de abrir.
    TestBed.inject(UsuarioActualService).establecer(USUARIO_ADMIN);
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

  it('marca «Fechas y cierre» como completa cuando tiene las cuatro fechas del ciclo de vida', async () => {
    const completaFechas = () => !!raiz().querySelector('.indice__enlace[href="#seccion-fechas"] .indice__icono--completa');
    await abrir(contrato({ estado: 'TERMINADO', fechaSuscripcion: '2026-03-10', fechaInicio: '2026-03-12', fechaTerminacion: '2026-12-11' }));
    expect(completaFechas()).toBe(false);
    await escribir('c-acta-final', '2026-12-18');
    expect(completaFechas()).toBe(true);
  });

  it('el resumen calculado lleva un ícono de solo consulta, no el de pendiente', async () => {
    await abrir();
    const enlace = raiz().querySelector('.indice__enlace[href="#seccion-resumen"]')!;
    expect(enlace.querySelector('.indice__icono')!.textContent!.trim()).toBe('calculate');
    expect(enlace.textContent).toContain('Solo consulta');
  });

  it('sin tipo de seguimiento guardado ofrece guardar el contrato y registrar al supervisor en un paso', async () => {
    await abrir();
    const seccion = () => raiz().querySelector('app-seccion-seguimiento')!;
    expect(seccion().textContent).toContain('primero elija el tipo de seguimiento');

    await elegir('c-tipo-seguimiento', 'SUPERVISOR');
    const boton = [...seccion().querySelectorAll('button')].find((b) => b.textContent!.includes('Guardar el contrato y registrar'))!;
    expect(boton.textContent).toContain('registrar supervisor');
    boton.click();
    await estable();

    const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === url);
    expect(peticion.request.body).toMatchObject({ tipoSeguimientoId: 32 });
    peticion.flush(contrato({ tipoSeguimientoId: 32 }));
    await estable();
    await estable();
    expect(seccion().querySelector('.seguimiento__formulario')!.textContent).toContain('Registrar');
  });

  it('si ya se escribió la suscripción, guarda sin esas fechas y las deja pendientes', async () => {
    await abrir();
    await escribir('c-suscripcion', '2026-03-10');
    await elegir('c-tipo-seguimiento', 'SUPERVISOR');
    [...raiz().querySelectorAll<HTMLButtonElement>('app-seccion-seguimiento button')]
      .find((b) => b.textContent!.includes('Guardar el contrato y registrar'))!
      .click();
    await estable();

    const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === url);
    expect(peticion.request.body).toMatchObject({ tipoSeguimientoId: 32, fechaSuscripcion: null });
    peticion.flush(contrato({ tipoSeguimientoId: 32 }));
    await estable();
    await estable();
    expect(campo('c-suscripcion').value).toBe('2026-03-10');
    expect(raiz().textContent).toContain('Hay cambios sin guardar');
    expect(TestBed.inject(NotificacionService).actual()?.texto).toContain('La fecha de suscripción quedó escrita sin guardar');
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

  describe('como abogado', () => {
    beforeEach(() => TestBed.inject(UsuarioActualService).establecer(USUARIO_ABOGADO));

    it('no anula ni registra el cierre, y no cambia el responsable', async () => {
      await abrir(
        contrato({
          estado: 'TERMINADO',
          fechaSuscripcion: '2026-03-10',
          fechaInicio: '2026-03-12',
          fechaTerminacion: '2026-07-10',
        }),
      );
      expect(raiz().textContent).not.toContain('Anular número');
      expect(campo('c-acta-final').disabled).toBe(true);
      expect(campo('c-certificacion').disabled).toBe(true);
      expect(campo<HTMLSelectElement>('c-responsable').disabled).toBe(true);
      expect(raiz().textContent).toContain('El acta final y la certificación de pago las registra el administrador');
    });

    it('guarda solo con PUT: el cierre es del administrador', async () => {
      await abrir();
      await escribir('c-objeto', 'Objeto corregido');
      await enviar();
      http.expectOne((r) => r.method === 'PUT' && r.url === url).flush(contrato({ objeto: 'Objeto corregido' }));
      http.expectNone((r) => r.url.endsWith('/cierre'));
      await estable();
    });

    it('lee las observaciones, pero no las agrega ni las resuelve', async () => {
      await abrir();
      // Solo aparece el botón de los campos que tienen observaciones (el objeto).
      expect(raiz().querySelector('app-boton-observaciones[campo="OBJETO"] button')).not.toBeNull();
      expect(raiz().querySelector('app-boton-observaciones[campo="IVA"] button')).toBeNull();

      raiz().querySelector<HTMLButtonElement>('app-boton-observaciones[campo="OBJETO"] button')!.click();
      await estable();
      http.expectOne((r) => r.url === `${url}/observaciones`).flush([
        {
          id: 1,
          contratoId: 7,
          campo: 'OBJETO',
          campoEtiqueta: 'Objeto del contrato',
          texto: 'Falta el proyecto',
          creadoEn: '2026-11-28T09:15:00',
          resuelta: false,
          respuesta: null,
          resueltaEn: null,
        },
      ]);
      await estable();
      const panel = raiz().querySelector('#panel-observaciones')!;
      expect(panel.textContent).toContain('Falta el proyecto');
      expect(panel.textContent).toContain('las registra y las resuelve el administrador');
      expect(panel.querySelector('form.nueva')).toBeNull();
      expect([...panel.querySelectorAll('button')].some((b) => b.textContent!.includes('Resolver'))).toBe(false);
    });
  });
});
