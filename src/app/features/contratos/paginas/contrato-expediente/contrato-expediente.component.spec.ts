import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ContratoSuspendidoService } from '@core/eventos/contrato-suspendido.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';
import { abogado } from '@features/abogados/paginas/datos-prueba';
import { PINO } from '@features/maestros/ordenadores-gasto/paginas/datos-prueba';

import {
  ASEGURADORAS,
  CAMPOS,
  CLASES,
  FUENTES,
  RIESGOS_ASEGURADOS,
  TIPOS_ADICION,
  TIPOS_ANTICIPO,
  TIPOS_GARANTIA,
  TIPOS_SEGUIMIENTO,
  USUARIO_ABOGADO,
  USUARIO_ADMIN,
  contrato,
  documento,
  modificacion,
  poliza,
  suspension,
} from '../../datos-prueba';
import { CodigoUnspsc, Contrato, DocumentoPresupuestal, Modificacion, Poliza, ResumenContrato } from '../../modelos/contrato';
import { Suspension } from '../../modelos/suspension';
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

  async function abrir(
    datos: Contrato = contrato(),
    modificaciones: Modificacion[] = [],
    documentos: {
      cdp?: DocumentoPresupuestal[];
      rp?: DocumentoPresupuestal[];
      unspsc?: CodigoUnspsc[];
      polizas?: Poliza[];
      suspensiones?: Suspension[];
    } = {},
  ): Promise<void> {
    await harness.navigateByUrl('/contratos/7');
    http.expectOne(url).flush(datos);
    http.expectOne(`${url}/seguimientos`).flush([]);
    http.expectOne(`${url}/modificaciones`).flush(modificaciones);
    http.expectOne(`${url}/cdp`).flush(documentos.cdp ?? []);
    http.expectOne(`${url}/rp`).flush(documentos.rp ?? []);
    http.expectOne(`${url}/unspsc`).flush(documentos.unspsc ?? []);
    http.expectOne(`${url}/polizas`).flush(documentos.polizas ?? []);
    http.expectOne(`${url}/suspensiones`).flush(documentos.suspensiones ?? []);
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
    http.expectOne(`${api}/catalogos/TIPO_ADICION/items`).flush(TIPOS_ADICION);
    http.expectOne(`${api}/catalogos/ASEGURADORA/items`).flush(ASEGURADORAS);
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
    expect(raiz().querySelectorAll('.indice__enlace').length).toBe(10);
    expect(raiz().textContent).toContain('Para registrar la suscripción faltan');
    expect(raiz().textContent).toContain('contratista');
    // El botón del objeto muestra su observación pendiente.
    const boton = raiz().querySelector('app-boton-observaciones[campo="OBJETO"] button')!;
    expect(boton.getAttribute('aria-label')).toContain('1 pendiente');
  });

  it('un contrato sin número heredado no muestra la nota del número anterior', async () => {
    await abrir();
    expect(raiz().querySelector('.cabecera__heredado')).toBeNull();
  });

  it('un contrato migrado muestra su número anterior al sistema, sin campo para editarlo', async () => {
    const migrado = contrato({ numero: '6.1-18.1/001-2024', numeroHeredado: '6.1-18.1/001-2024', consecutivo: null });
    await abrir(migrado);
    expect(raiz().querySelector('h1')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Contrato 6.1-18.1/001-2024');
    expect(raiz().querySelector('.cabecera__heredado')!.textContent!.trim()).toBe('Número anterior al sistema');
    // Solo lectura: ningún campo del formulario lo contiene ni lo permite escribir.
    const campos = [...raiz().querySelectorAll<HTMLInputElement>('input, textarea, select')];
    expect(campos.some((c) => c.value === '6.1-18.1/001-2024')).toBe(false);
    expect(raiz().querySelector('[id*="heredado"], [formcontrolname*="eredado"]')).toBeNull();

    // El PUT no envía el número heredado.
    await escribir('c-objeto', 'Convenio de cooperación');
    await enviar();
    const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === url);
    expect(Object.keys(peticion.request.body)).not.toContain('numeroHeredado');
    peticion.flush(migrado);
    await estable();
  });

  it('marca «Fechas y cierre» como completa cuando tiene las cuatro fechas del ciclo de vida', async () => {
    const completaFechas = () => !!raiz().querySelector('.indice__enlace[href="#seccion-fechas"] .indice__icono--completa');
    await abrir(contrato({ estado: 'TERMINADO', fechaSuscripcion: '2026-03-10', fechaInicio: '2026-03-12', fechaTerminacion: '2026-12-11' }));
    expect(completaFechas()).toBe(false);
    await escribir('c-acta-final', '2026-12-18');
    expect(completaFechas()).toBe(true);
  });

  describe('fecha de vencimiento del plazo', () => {
    const ayudaEfectiva = () => raiz().querySelector('#c-terminacion-ayuda')!.textContent!.replace(/\s+/g, ' ').trim();
    const ayuda = () => raiz().querySelector('#c-terminacion-pactada-ayuda')!.textContent!.replace(/\s+/g, ' ').trim();
    const botonSugerida = () =>
      [...raiz().querySelectorAll<HTMLButtonElement>('#seccion-fechas button')].find((b) =>
        b.textContent!.includes('Usar la fecha sugerida'),
      );

    it('sin fecha de inicio está deshabilitada y no sugiere nada', async () => {
      await abrir();
      expect(campo('c-terminacion-pactada').disabled).toBe(true);
      expect(ayuda()).toBe(
        'Fecha en que vence el plazo pactado, incluidas las prórrogas. Actualícela con cada otrosí de tiempo. Es la que se reporta al SIRECI.',
      );
      expect(botonSugerida()).toBeUndefined();
    });

    it('sugiere la fecha con meses de 30 días, la copia al campo y sigue al plazo escrito', async () => {
      await abrir(contrato({ estado: 'EN_EJECUCION', fechaSuscripcion: '2026-03-05', fechaInicio: '2026-03-10', plazoDias: 90 }));
      expect(campo('c-terminacion-pactada').disabled).toBe(false);
      // Del 10 de marzo, 90 días comerciales: 9 de junio.
      expect(ayuda()).toContain('Es la que se reporta al SIRECI. Sugerida (meses de 30 días): 09/06/2026.');

      botonSugerida()!.click();
      await estable();
      expect(campo('c-terminacion-pactada').value).toBe('2026-06-09');
      expect(botonSugerida()).toBeUndefined();
      expect(raiz().textContent).toContain('Hay cambios sin guardar');

      // La sugerencia sigue a lo escrito: con 100 días cambia y vuelve a ofrecerse.
      await escribir('c-plazo', '100');
      expect(ayuda()).toContain('19/06/2026');
      expect(botonSugerida()).toBeDefined();
    });

    it('distingue el vencimiento del plazo de la terminación efectiva en etiquetas y ayudas', async () => {
      const etiqueta = (id: string) => raiz().querySelector(`label[for="${id}"]`)!.textContent!.trim();
      const intro = () => raiz().querySelector('#seccion-fechas > p')!.textContent!.replace(/\s+/g, ' ');

      await abrir();
      expect(etiqueta('c-terminacion-pactada')).toBe('Fecha de vencimiento del plazo');
      expect(etiqueta('c-terminacion')).toBe('Fecha de terminación efectiva');
      expect(intro()).toContain(
        'El vencimiento del plazo incluye las prórrogas y se reporta al SIRECI; la terminación efectiva es la fecha real de cierre.',
      );
      // Sin inicio no hay estimada: se omite solo esa parte.
      expect(ayudaEfectiva()).toBe(
        'Fecha en que el contrato terminó realmente. Llénela al cerrar el contrato, incluso si terminó antes del plazo.',
      );
    });

    it('con fecha estimada la agrega a la ayuda de la terminación efectiva', async () => {
      await abrir(
        contrato({
          estado: 'EN_EJECUCION',
          fechaSuscripcion: '2026-03-05',
          fechaInicio: '2026-03-10',
          plazoDias: 90,
          resumen: { fechaTerminacionEstimada: '2026-06-07' } as ResumenContrato,
        }),
      );
      expect(ayudaEfectiva()).toBe(
        'Fecha en que el contrato terminó realmente. Llénela al cerrar el contrato, incluso si terminó antes del plazo. ' +
          'Estimada: 07/06/2026. Puede diferir unos días de la sugerida porque cuenta días calendario.',
      );
      expect(ayuda()).toContain('Sugerida (meses de 30 días): 09/06/2026.');
    });

    it('marca el error si es anterior al inicio y ubica el del backend junto al campo', async () => {
      await abrir(contrato({ estado: 'EN_EJECUCION', fechaSuscripcion: '2026-03-05', fechaInicio: '2026-03-10', plazoDias: 90 }));
      await escribir('c-terminacion-pactada', '2026-03-01');
      expect(error('c-terminacion-pactada')).toBe('No puede ser anterior al inicio (10/03/2026).');
    });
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

  const opcionesClase = () => [...campo<HTMLSelectElement>('c-clase').options].map((o) => o.textContent!.trim());

  it('un contrato ofrece solo las clases del ámbito CONTRATO', async () => {
    await abrir();
    expect(opcionesClase()).toEqual(['Sin definir', '23 PRESTACIÓN DE SERVICIOS', '30 OTROS']);
    expect(raiz().querySelector('#c-clase-ayuda')!.textContent).not.toContain('F5.4');
  });

  it('el contrato interadministrativo (6.1-17.17) ofrece solo la clase de convenio 1 y va al F5.4', async () => {
    await abrir(contrato({ serieCodigo: '6.1-17.17', claseContratoId: null }));
    const opciones = opcionesClase;
    expect(opciones()).toEqual(['Sin definir', '1 CONTRATO / CONVENIO INTERADMINISTRATIVO']);
    expect(raiz().querySelector('#c-clase-ayuda')!.textContent).toContain('se reporta en el F5.4');
  });

  it('el objeto admite 1000 caracteres y avisa, sin bloquear, si pasa de lo que admite el SIRECI', async () => {
    await abrir();
    expect(campo('c-objeto').getAttribute('maxlength')).toBe('1000');
    await escribir('c-objeto', 'a'.repeat(390));
    expect(raiz().querySelector('#c-objeto-ayuda .aviso-sireci')).toBeNull();
    await escribir('c-objeto', 'a'.repeat(450));
    expect(raiz().querySelector('#c-objeto-ayuda')!.textContent).toContain('450 de 1000');
    expect(raiz().querySelector('#c-objeto-ayuda .aviso-sireci')!.textContent).toContain('El SIRECI admite 390');
    expect(error('c-objeto')).toBe('');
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
      fechaTerminacionPactada: null,
      presupuesto: { rubroId: null, valorAnticipo: null },
    });
    peticion.flush(contrato({ objeto: 'Apoyo profesional', valorSinIva: 1000000, iva: 190000, valorInicial: 1190000 }));
    await estable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Contrato guardado');
    expect(raiz().textContent).toContain('Sin cambios pendientes');
  });

  it('los valores en pesos no admiten centavos', async () => {
    await abrir();
    expect(campo('c-valor').getAttribute('step')).toBe('1');
    await escribir('c-valor', '1500000.50');
    await escribir('c-iva', '285000');
    await enviar();
    expect(error('c-valor')).toBe('Escriba el valor en pesos, sin centavos.');
    expect(error('c-iva')).toBe('');
    http.expectNone((r) => r.method === 'PUT');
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

    it('no modifica la fecha de terminación ni la pactada, aunque tenga fecha de inicio', async () => {
      await abrir(contrato({ estado: 'EN_EJECUCION', fechaSuscripcion: '2026-03-05', fechaInicio: '2026-03-10', plazoDias: 90 }));
      expect(campo('c-inicio').disabled).toBe(false);
      expect(campo('c-terminacion').disabled).toBe(true);
      expect(campo('c-terminacion-pactada').disabled).toBe(true);
      expect(raiz().querySelector('#c-terminacion-ayuda')!.textContent!.replace(/\s+/g, ' ')).toContain(
        'La registra el administrador. Fecha en que el contrato terminó realmente.',
      );
      expect(raiz().querySelector('#c-terminacion-pactada-ayuda')!.textContent).toContain('La registra el administrador');
      const sugerida = [...raiz().querySelectorAll('#seccion-fechas button')].some((b) =>
        b.textContent!.includes('Usar la fecha sugerida'),
      );
      expect(sugerida).toBe(false);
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

  describe('adiciones (otrosíes)', () => {
    const resumen = (cambios: Partial<ResumenContrato> = {}): ResumenContrato => ({
      valorInicial: 10000000,
      adicionesValor: 0,
      valorFinal: 10000000,
      plazoDias: 90,
      adicionesDias: 0,
      plazoTotal: 90,
      tipoAdicion: 'SIN_ADICION',
      valorAnticipo: 0,
      pagosAcumulados: 0,
      pagosRegistrados: 0,
      numeroPagosPactados: 3,
      saldo: 10000000,
      valorDiario: 111111.11,
      diasEjecutados: 0,
      avanceFisicoProgramado: 0,
      avanceFisicoReal: 0,
      avancePresupuestalProgramado: 0,
      avancePresupuestalReal: 0,
      fechaTerminacionEstimada: '2026-06-08',
      fechaTerminacionPactadaSugerida: '2026-06-07',
      semestreFinalizacion: '2026-1',
      ...cambios,
    });
    const suscrito = (cambios: Partial<Contrato> = {}) =>
      contrato({
        estado: 'EN_EJECUCION',
        fechaSuscripcion: '2026-03-05',
        fechaInicio: '2026-03-10',
        valorSinIva: 10000000,
        iva: 0,
        valorInicial: 10000000,
        plazoDias: 90,
        resumen: resumen(),
        ...cambios,
      });
    const seccion = () => raiz().querySelector('app-seccion-adiciones')!;
    const boton = (texto: string) =>
      [...seccion().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes(texto));
    const clic = async (b: HTMLElement | undefined) => {
      b!.click();
      await estable();
    };

    it('sin suscripción guardada no ofrece registrar adiciones', async () => {
      await abrir();
      expect(seccion().textContent).toContain('El contrato no tiene adiciones.');
      expect(seccion().textContent).toContain('Las adiciones se registran cuando el contrato está suscrito');
      expect(boton('Registrar adición')).toBeUndefined();
      const enlace = raiz().querySelector('.indice__enlace[href="#seccion-adiciones"]')!;
      expect(enlace.querySelector('.indice__icono')!.textContent!.trim()).toBe('remove');
    });

    it('registra una adición en valor y tiempo y recalcula el resumen sin tocar el formulario', async () => {
      await abrir(suscrito());
      await escribir('c-objeto', 'Objeto cambiado sin guardar');
      await clic(boton('Registrar adición'));
      // Sin tipo no se piden valor ni días; los tipos que se registran no incluyen «sin adición».
      expect(campo('adicion-valor')).toBeNull();
      expect([...campo<HTMLSelectElement>('adicion-tipo').options].some((o) => o.textContent!.includes('NO SE HA'))).toBe(false);
      await elegir('adicion-tipo', 'EN VALOR y EN TIEMPO');
      await escribir('adicion-valor', '2000000');
      await escribir('adicion-dias', '30');
      await escribir('adicion-fecha', '2026-04-15');
      await escribir('adicion-documento', ' Otrosí 1 ');
      await clic(boton('Registrar adición'));

      const peticion = http.expectOne((r) => r.method === 'POST' && r.url === `${url}/modificaciones`);
      expect(peticion.request.body).toEqual({
        tipoAdicionId: 63,
        valor: 2000000,
        dias: 30,
        fecha: '2026-04-15',
        documento: 'Otrosí 1',
        observacion: null,
      });
      peticion.flush(
        modificacion(1, {
          tipoAdicionId: 63,
          tipoAdicionCodigo: 'VALOR_TIEMPO',
          tipoAdicionEtiqueta: '3 ADICIÓN EN VALOR y EN TIEMPO',
          valor: 2000000,
          dias: 30,
        }),
      );
      await estable();
      http
        .expectOne(`${url}/resumen`)
        .flush(resumen({ adicionesValor: 2000000, valorFinal: 12000000, adicionesDias: 30, plazoTotal: 120, saldo: 12000000 }));
      await estable();

      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Adición registrada');
      expect(seccion().querySelectorAll('tbody tr').length).toBe(1);
      expect(seccion().querySelector('tbody')!.textContent).toContain('$2.000.000');
      expect(campo('resumen-valor-final').value).toBe('$12.000.000');
      expect(campo('resumen-plazo-total').value).toBe('120 días');
      // Lo escrito en el contrato sigue pendiente de guardar.
      expect(campo('c-objeto').value).toBe('Objeto cambiado sin guardar');
      expect(raiz().textContent).toContain('Hay cambios sin guardar');
      const enlace = raiz().querySelector('.indice__enlace[href="#seccion-adiciones"]')!;
      expect(enlace.querySelector('.indice__icono--completa')).not.toBeNull();
    });

    it('no envía sin los datos que pide el tipo ni con fecha anterior a la suscripción', async () => {
      await abrir(suscrito());
      await clic(boton('Registrar adición'));
      await elegir('adicion-tipo', 'EN TIEMPO (PRÓRROGAS)');
      expect(campo('adicion-valor')).toBeNull();
      await escribir('adicion-fecha', '2026-03-01');
      await clic(boton('Registrar adición'));
      expect(error('adicion-dias')).toBe('Escriba los días de la prórroga.');
      expect(error('adicion-fecha')).toBe('No puede ser anterior a la suscripción del contrato (05/03/2026).');
      http.expectNone((r) => r.method === 'POST');
    });

    it('corrige una adición y muestra el aviso del backend', async () => {
      await abrir(suscrito(), [modificacion(1)]);
      await clic(seccion().querySelector<HTMLButtonElement>('button[aria-label="Corregir el otrosí del 15/04/2026"]')!);
      expect(campo('adicion-valor').value).toBe('1000000');
      await escribir('adicion-valor', '6000000');
      await clic(boton('Guardar corrección'));
      const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === `${url}/modificaciones/1`);
      expect(peticion.request.body).toMatchObject({ tipoAdicionId: 61, valor: 6000000, dias: null });
      peticion.flush(
        modificacion(1, {
          valor: 6000000,
          advertencias: ['Las adiciones en valor ($6.000.000) superan el 50 % del valor inicial ($10.000.000)'],
        }),
      );
      await estable();
      http.expectOne(`${url}/resumen`).flush(resumen({ adicionesValor: 6000000, valorFinal: 16000000 }));
      await estable();
      expect(seccion().textContent).toContain('superan el 50 % del valor inicial');
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Adición corregida');
    });

    it('borra con confirmación y muestra el rechazo del backend en la ventana', async () => {
      await abrir(suscrito(), [modificacion(1), modificacion(2, { fecha: '2026-05-02', valor: 500000 })]);
      expect(seccion().querySelector('tfoot')!.textContent).toContain('$1.500.000');
      await clic(seccion().querySelector<HTMLButtonElement>('button[aria-label="Borrar el otrosí del 02/05/2026"]')!);
      const modal = raiz().querySelector('#modal-borrar-adicion')!;
      expect(modal.textContent).toContain('$500.000');
      modal.querySelector<HTMLButtonElement>('.btn-primary')!.click();
      await estable();
      http
        .expectOne((r) => r.method === 'DELETE' && r.url === `${url}/modificaciones/2`)
        .flush(
          { codigoError: 'GC-0002', mensaje: 'El saldo del contrato 6.1-17.13/024 quedaría negativo (-100)', codigoHttp: 400 },
          { status: 400, statusText: 'Bad Request' },
        );
      await estable();
      expect(modal.textContent).toContain('quedaría negativo');
      expect(seccion().querySelectorAll('tbody tr').length).toBe(2);

      modal.querySelector<HTMLButtonElement>('.btn-primary')!.click();
      await estable();
      http.expectOne((r) => r.method === 'DELETE' && r.url === `${url}/modificaciones/2`).flush(null);
      await estable();
      http.expectOne(`${url}/resumen`).flush(resumen({ adicionesValor: 1000000, valorFinal: 11000000 }));
      await estable();
      expect(seccion().querySelectorAll('tbody tr').length).toBe(1);
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Adición borrada');
    });

    it('el abogado también registra y corrige adiciones', async () => {
      TestBed.inject(UsuarioActualService).establecer(USUARIO_ABOGADO);
      await abrir(suscrito(), [modificacion(1)]);
      expect(boton('Registrar adición')).toBeDefined();
      expect(boton('Corregir')).toBeDefined();
    });

    it('en un contrato anulado las adiciones son de solo lectura', async () => {
      await abrir(contrato({ estado: 'ANULADO', motivoAnulacion: 'No se usó', fechaAnulacion: '2026-03-01' }));
      expect(seccion().textContent).toContain('No se registraron adiciones.');
      expect(boton('Registrar adición')).toBeUndefined();
      expect(seccion().querySelector('tbody')).toBeNull();
      expect(seccion().textContent).not.toContain('Las adiciones se registran cuando');
    });
  });

  describe('pólizas', () => {
    const seccion = () => raiz().querySelector('app-seccion-polizas')!;
    const boton = (texto: string) =>
      [...seccion().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes(texto));
    const clic = async (b: HTMLElement | undefined) => {
      b!.click();
      await estable();
    };
    const icono = () => raiz().querySelector('.indice__enlace[href="#seccion-polizas"] .indice__icono')!;
    /** El formulario pide las listas del SIRECI al abrirse. */
    const responderListas = async () => {
      http.expectOne(`${api}/tipos-garantia`).flush(TIPOS_GARANTIA);
      http.expectOne(`${api}/riesgos-asegurados`).flush(RIESGOS_ASEGURADOS);
      await estable();
    };

    it('registra una póliza con aseguradora activa y el índice la marca', async () => {
      await abrir();
      expect(seccion().textContent).toContain('El contrato no tiene pólizas registradas.');
      expect(icono().textContent!.trim()).toBe('remove');
      await clic(boton('Registrar póliza'));
      await responderListas();
      // La aseguradora inactiva no se ofrece para una póliza nueva.
      expect([...campo<HTMLSelectElement>('poliza-aseguradora').options].map((o) => o.textContent!.trim())).not.toContain(
        'ASEGURADORA ANTIGUA (inactiva)',
      );
      await escribir('poliza-numero', ' cu-994-1 ');
      await elegir('poliza-aseguradora', 'SEGUROS DEL ESTADO');
      await escribir('poliza-vigencia', '2026-12-31');
      await clic(boton('Registrar póliza'));

      const peticion = http.expectOne((r) => r.method === 'POST' && r.url === `${url}/polizas`);
      expect(peticion.request.body).toEqual({
        numero: 'cu-994-1',
        aseguradoraId: 72,
        vigenciaHasta: '2026-12-31',
        tipoGarantiaId: null,
        riesgoAseguradoId: null,
      });
      peticion.flush(poliza(1, { numero: 'CU-994-1', aseguradoraId: 72, aseguradoraNombre: 'SEGUROS DEL ESTADO' }));
      await estable();
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Póliza registrada');
      expect(seccion().querySelector('tbody')!.textContent).toContain('SEGUROS DEL ESTADO');
      expect(icono().classList).toContain('indice__icono--completa');
      expect(raiz().textContent).not.toContain('Hay cambios sin guardar');
    });

    it('no envía sin número ni aseguradora, ni con un número repetido', async () => {
      await abrir(contrato(), [], { polizas: [poliza(1, { numero: 'CU-1' })] });
      await clic(boton('Registrar póliza'));
      await responderListas();
      await clic(boton('Registrar póliza'));
      expect(error('poliza-numero')).toBe('Escriba el número de la póliza.');
      expect(error('poliza-aseguradora')).toBe('Elija la aseguradora.');
      await escribir('poliza-numero', 'cu-1');
      expect(error('poliza-numero')).toBe('El contrato ya tiene la póliza CU-1.');
      http.expectNone((r) => r.method === 'POST');
    });

    it('corrige una póliza que conserva su aseguradora inactiva', async () => {
      await abrir(contrato(), [], {
        polizas: [poliza(5, { aseguradoraId: 73, aseguradoraNombre: 'ASEGURADORA ANTIGUA', vigenciaHasta: null })],
      });
      await clic(seccion().querySelector<HTMLButtonElement>('button[aria-label="Corregir la póliza POL-5"]')!);
      await responderListas();
      expect(campo<HTMLSelectElement>('poliza-aseguradora').selectedOptions[0].textContent).toContain(
        'ASEGURADORA ANTIGUA (inactiva)',
      );
      await escribir('poliza-vigencia', '2027-01-31');
      await clic(boton('Guardar corrección'));
      const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === `${url}/polizas/5`);
      expect(peticion.request.body).toEqual({
        numero: 'POL-5',
        aseguradoraId: 73,
        vigenciaHasta: '2027-01-31',
        tipoGarantiaId: null,
        riesgoAseguradoId: null,
      });
      peticion.flush(poliza(5, { aseguradoraId: 73, aseguradoraNombre: 'ASEGURADORA ANTIGUA', vigenciaHasta: '2027-01-31' }));
      await estable();
      expect(seccion().querySelector('tbody')!.textContent).toContain('31/01/2027');
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Póliza corregida');
    });

    it('avisa con texto la póliza vencida y borra con confirmación', async () => {
      await abrir(contrato(), [], { polizas: [poliza(1, { vigenciaHasta: '2020-01-31' }), poliza(2)] });
      const filas = seccion().querySelectorAll('tbody tr');
      expect(filas[0].textContent).toContain('Vencida');
      expect(filas[1].textContent).not.toContain('Vencida');

      await clic(seccion().querySelector<HTMLButtonElement>('button[aria-label="Borrar la póliza POL-1"]')!);
      const modal = raiz().querySelector('#modal-borrar-poliza')!;
      expect(modal.textContent).toContain('POL-1');
      modal.querySelector<HTMLButtonElement>('.btn-primary')!.click();
      await estable();
      http.expectOne((r) => r.method === 'DELETE' && r.url === `${url}/polizas/1`).flush(null);
      await estable();
      expect(seccion().querySelectorAll('tbody tr').length).toBe(1);
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Póliza borrada');
    });

    it('el abogado también las registra y corrige', async () => {
      TestBed.inject(UsuarioActualService).establecer(USUARIO_ABOGADO);
      await abrir(contrato(), [], { polizas: [poliza(1)] });
      expect(boton('Registrar póliza')).toBeDefined();
      expect(boton('Corregir')).toBeDefined();
    });

    it('en un contrato anulado son de solo lectura', async () => {
      await abrir(contrato({ estado: 'ANULADO', motivoAnulacion: 'No se usó', fechaAnulacion: '2026-03-01' }), [], {
        polizas: [poliza(1)],
      });
      expect(seccion().querySelector('tbody')!.textContent).toContain('POL-1');
      expect(seccion().querySelector('.celda-acciones')).toBeNull();
      expect(boton('Registrar póliza')).toBeUndefined();
    });
  });

  describe('códigos UNSPSC', () => {
    const seccion = () => raiz().querySelector('app-seccion-unspsc')!;
    const agregar = async () => {
      [...seccion().querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes('Agregar'))!.click();
      await estable();
    };
    const codigos = () =>
      [...seccion().querySelectorAll('.unspsc__codigo > span:first-child')].map((s) => s.textContent!.trim());

    it('el abogado escribe un código con espacios y queda ordenado, sin tocar el formulario del contrato', async () => {
      TestBed.inject(UsuarioActualService).establecer(USUARIO_ABOGADO);
      await abrir(contrato(), [], { unspsc: [{ id: 1, codigo: '86101700' }] });
      await escribir('c-unspsc', ' 80 11 16 00 ');
      await agregar();
      const peticion = http.expectOne((r) => r.method === 'POST' && r.url === `${url}/unspsc`);
      expect(peticion.request.body).toEqual({ codigo: '80111600' });
      peticion.flush({ id: 2, codigo: '80111600' });
      await estable();
      expect(codigos()).toEqual(['80111600', '86101700']);
      expect(campo('c-unspsc').value).toBe('');
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Código UNSPSC agregado');
      expect(raiz().textContent).not.toContain('Hay cambios sin guardar');
    });

    it('Enter agrega el código y no envía el contrato', async () => {
      await abrir();
      await escribir('c-unspsc', '80111600');
      campo('c-unspsc').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
      await estable();
      http.expectOne((r) => r.method === 'POST' && r.url === `${url}/unspsc`).flush({ id: 3, codigo: '80111600' });
      await estable();
      http.expectNone((r) => r.method === 'PUT');
      expect(codigos()).toEqual(['80111600']);
    });

    it('no envía un código sin 8 dígitos ni uno repetido, y muestra el rechazo del backend', async () => {
      await abrir(contrato(), [], { unspsc: [{ id: 1, codigo: '86101700' }] });
      await agregar();
      expect(error('c-unspsc')).toBe('Escriba el código UNSPSC.');
      await escribir('c-unspsc', '8011-16');
      await agregar();
      expect(error('c-unspsc')).toBe('El código UNSPSC tiene 8 dígitos, sin letras ni puntos. Por ejemplo, 80111600.');
      await escribir('c-unspsc', '86101700');
      await agregar();
      expect(error('c-unspsc')).toBe('El contrato ya tiene el código 86101700.');
      http.expectNone((r) => r.method === 'POST');

      await escribir('c-unspsc', '80111600');
      await agregar();
      http
        .expectOne((r) => r.method === 'POST' && r.url === `${url}/unspsc`)
        .flush(
          { codigoError: 'GC-0003', mensaje: 'El contrato 6.1-17.13/024 ya tiene el código UNSPSC 80111600', codigoHttp: 409 },
          { status: 409, statusText: 'Conflict' },
        );
      await estable();
      expect(error('c-unspsc')).toBe('El contrato 6.1-17.13/024 ya tiene el código UNSPSC 80111600');
    });

    it('quita un código sin confirmación', async () => {
      await abrir(contrato(), [], { unspsc: [{ id: 1, codigo: '80111600' }, { id: 2, codigo: '86101700' }] });
      seccion().querySelector<HTMLButtonElement>('button[aria-label="Quitar el código 80111600"]')!.click();
      await estable();
      http.expectOne((r) => r.method === 'DELETE' && r.url === `${url}/unspsc/1`).flush(null);
      await estable();
      expect(codigos()).toEqual(['86101700']);
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Código UNSPSC quitado');
    });

    it('son obligatorios para suscribir: el aviso, la fecha y el check de Datos generales', async () => {
      const generalesCompleta = () =>
        !!raiz().querySelector('.indice__enlace[href="#seccion-generales"] .indice__icono--completa');
      await abrir(contrato({ claseContratoId: 23 }), [], { cdp: [documento(1)] });
      expect(raiz().querySelector('.vri-alerta')!.textContent).toContain('código UNSPSC');
      expect(seccion().textContent).toContain('Obligatorio para registrar la suscripción.');
      expect(generalesCompleta()).toBe(false);

      await escribir('c-suscripcion', '2026-03-10');
      await enviar();
      expect(error('c-suscripcion')).toBe('La suscripción exige al menos un código UNSPSC: agréguelo en la sección Datos generales.');
      http.expectNone((r) => r.method === 'PUT');

      await escribir('c-unspsc', '80111600');
      await agregar();
      http.expectOne((r) => r.method === 'POST' && r.url === `${url}/unspsc`).flush({ id: 4, codigo: '80111600' });
      await estable();
      expect(generalesCompleta()).toBe(true);
      expect(raiz().querySelector('.vri-alerta')!.textContent).not.toContain('código UNSPSC');
    });

    it('muestra junto al campo el rechazo al quitar el único código de un contrato suscrito', async () => {
      await abrir(contrato({ estado: 'SUSCRITO', fechaSuscripcion: '2026-03-10' }), [], {
        unspsc: [{ id: 1, codigo: '80111600' }],
      });
      seccion().querySelector<HTMLButtonElement>('button[aria-label="Quitar el código 80111600"]')!.click();
      await estable();
      http
        .expectOne((r) => r.method === 'DELETE' && r.url === `${url}/unspsc/1`)
        .flush(
          {
            codigoError: 'GC-0002',
            mensaje: 'No se puede quitar el código UNSPSC 80111600: es el único del contrato 6.1-17.13/024, que ya está suscrito. Agregue otro antes de quitarlo',
            codigoHttp: 400,
          },
          { status: 400, statusText: 'Bad Request' },
        );
      await estable();
      expect(error('c-unspsc')).toContain('Agregue otro antes de quitarlo');
      expect(codigos()).toEqual(['80111600']);
    });

    it('en un contrato anulado son de solo lectura', async () => {
      await abrir(contrato({ estado: 'ANULADO', motivoAnulacion: 'No se usó', fechaAnulacion: '2026-03-01' }), [], {
        unspsc: [{ id: 1, codigo: '80111600' }],
      });
      expect(codigos()).toEqual(['80111600']);
      expect(seccion().querySelector('#c-unspsc')).toBeNull();
      expect(seccion().querySelector('.unspsc__quitar')).toBeNull();
    });
  });

  describe('CDP y RP', () => {
    const seccion = (tipo: 'cdp' | 'rp') =>
      raiz().querySelectorAll('app-seccion-documentos-presupuestales')[tipo === 'cdp' ? 0 : 1];
    const boton = (tipo: 'cdp' | 'rp', texto: string) =>
      [...seccion(tipo).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes(texto));
    const clic = async (b: HTMLElement | undefined) => {
      b!.click();
      await estable();
    };

    it('registra un CDP en trámite, sin valor ni fecha, y muestra el aviso del backend', async () => {
      await abrir();
      expect(seccion('cdp').textContent).toContain('El contrato no tiene CDP registrados.');
      await clic(boton('cdp', 'Registrar CDP'));
      await escribir('cdp-numero', ' cdp 123 ');
      await clic(boton('cdp', 'Registrar CDP'));

      const peticion = http.expectOne((r) => r.method === 'POST' && r.url === `${url}/cdp`);
      expect(peticion.request.body).toEqual({ numero: 'cdp 123', valor: null, fecha: null });
      peticion.flush(
        documento(1, {
          numero: 'CDP 123',
          valor: null,
          fecha: null,
          advertencias: ['La suma de los CDP ($0) es menor que el valor final del contrato ($10.000.000)'],
        }),
      );
      await estable();
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('CDP registrado');
      expect(seccion('cdp').querySelector('tbody')!.textContent).toContain('CDP 123');
      expect(seccion('cdp').textContent).toContain('es menor que el valor final');
      // Es una lista aparte: el contrato no queda con cambios sin guardar.
      expect(raiz().textContent).not.toContain('Hay cambios sin guardar');
      expect(seccion('rp').querySelector('tbody')).toBeNull();
    });

    it('no envía un número repetido ni un valor en cero', async () => {
      await abrir(contrato(), [], { cdp: [documento(1, { numero: 'CDP-10' })] });
      await clic(boton('cdp', 'Registrar CDP'));
      await escribir('cdp-numero', 'cdp-10');
      await escribir('cdp-valor', '0');
      await clic(boton('cdp', 'Registrar CDP'));
      expect(error('cdp-numero')).toBe('El contrato ya tiene el CDP CDP-10.');
      expect(error('cdp-valor')).toBe('El valor debe ser mayor que cero. Si no lo conoce, déjelo vacío.');
      http.expectNone((r) => r.method === 'POST');
    });

    it('corrige un RP sin darlo por repetido consigo mismo', async () => {
      await abrir(contrato(), [], { rp: [documento(3, { numero: 'RP-3', valor: 4000000 })] });
      await clic(seccion('rp').querySelector<HTMLButtonElement>('button[aria-label="Corregir el RP RP-3"]')!);
      expect(campo('rp-numero').value).toBe('RP-3');
      await escribir('rp-valor', '4500000');
      await clic(boton('rp', 'Guardar corrección'));
      const peticion = http.expectOne((r) => r.method === 'PUT' && r.url === `${url}/rp/3`);
      expect(peticion.request.body).toEqual({ numero: 'RP-3', valor: 4500000, fecha: '2026-02-20' });
      peticion.flush(documento(3, { numero: 'RP-3', valor: 4500000 }));
      await estable();
      expect(seccion('rp').querySelector('tbody')!.textContent).toContain('$4.500.000');
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('RP corregido');
    });

    it('muestra el 409 del backend junto al formulario', async () => {
      await abrir();
      await clic(boton('rp', 'Registrar RP'));
      await escribir('rp-numero', 'RP-9');
      await clic(boton('rp', 'Registrar RP'));
      http
        .expectOne((r) => r.method === 'POST' && r.url === `${url}/rp`)
        .flush(
          { codigoError: 'GC-0003', mensaje: 'El contrato 6.1-17.13/024 ya tiene el RP RP-9', codigoHttp: 409 },
          { status: 409, statusText: 'Conflict' },
        );
      await estable();
      expect(seccion('rp').querySelector('[role="alert"]')!.textContent).toContain('ya tiene el RP RP-9');
    });

    it('borra con confirmación y suma los valores', async () => {
      await abrir(contrato(), [], { cdp: [documento(1), documento(2, { valor: 3000000 })] });
      expect(seccion('cdp').querySelector('tfoot')!.textContent).toContain('$8.000.000');
      await clic(seccion('cdp').querySelector<HTMLButtonElement>('button[aria-label="Borrar el CDP CDP-2"]')!);
      const modal = raiz().querySelector('#modal-borrar-cdp')!;
      expect(modal.textContent).toContain('CDP-2');
      expect(modal.textContent).toContain('$3.000.000');
      modal.querySelector<HTMLButtonElement>('.btn-primary')!.click();
      await estable();
      http.expectOne((r) => r.method === 'DELETE' && r.url === `${url}/cdp/2`).flush(null);
      await estable();
      expect(seccion('cdp').querySelectorAll('tbody tr').length).toBe(1);
      expect(seccion('cdp').querySelector('tfoot')).toBeNull();
      expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('CDP borrado');
    });

    it('el abogado también los registra', async () => {
      TestBed.inject(UsuarioActualService).establecer(USUARIO_ABOGADO);
      await abrir(contrato(), [], { rp: [documento(3, { numero: 'RP-3' })] });
      expect(boton('cdp', 'Registrar CDP')).toBeDefined();
      expect(boton('rp', 'Corregir')).toBeDefined();
    });

    it('el check de Presupuesto exige al menos un CDP y un RP', async () => {
      const presupuestoCompleto = () =>
        !!raiz().querySelector('.indice__enlace[href="#seccion-presupuesto"] .indice__icono--completa');
      const datos = contrato();
      datos.presupuesto = {
        ...datos.presupuesto,
        rubroId: 3,
        rubroCodigo: '1052002',
        dependenciaAfectacion: 'Museo de Historia Natural',
        fuenteFinanciacionId: 51,
        tipoAnticipoId: 43,
        valorAnticipo: 0,
        dependenciaSolicitanteId: 1,
      };
      await abrir(datos, [], { cdp: [documento(1)] });
      expect(presupuestoCompleto()).toBe(false);
      expect(seccion('rp').textContent).toContain('Obligatorio para registrar la fecha de inicio.');

      await clic(boton('rp', 'Registrar RP'));
      await escribir('rp-numero', 'RP-1');
      await clic(boton('rp', 'Registrar RP'));
      http.expectOne((r) => r.method === 'POST' && r.url === `${url}/rp`).flush(documento(5, { numero: 'RP-1' }));
      await estable();
      expect(presupuestoCompleto()).toBe(true);
    });

    it('sin CDP no guarda la suscripción y lo incluye en lo que falta', async () => {
      await abrir(contrato(), [], { unspsc: [{ id: 1, codigo: '80111600' }] });
      expect(raiz().querySelector('.vri-alerta')!.textContent).toContain('CDP');
      expect(raiz().querySelector('.vri-alerta')!.textContent).not.toContain('código UNSPSC');
      await escribir('c-suscripcion', '2026-03-10');
      await enviar();
      expect(error('c-suscripcion')).toBe('La suscripción exige al menos un CDP: regístrelo en la sección Presupuesto.');
      http.expectNone((r) => r.method === 'PUT');
    });

    it('sin RP no guarda la fecha de inicio', async () => {
      await abrir(contrato({ estado: 'SUSCRITO', fechaSuscripcion: '2026-03-10' }), [], { cdp: [documento(1)] });
      await escribir('c-inicio', '2026-03-12');
      await enviar();
      expect(error('c-inicio')).toBe('El inicio exige al menos un RP: regístrelo en la sección Presupuesto.');
      http.expectNone((r) => r.method === 'PUT');
    });

    it('en un contrato anulado son de solo lectura', async () => {
      await abrir(contrato({ estado: 'ANULADO', motivoAnulacion: 'No se usó', fechaAnulacion: '2026-03-01' }), [], {
        cdp: [documento(1)],
      });
      expect(seccion('cdp').querySelector('tbody')!.textContent).toContain('CDP-1');
      expect(seccion('cdp').querySelector('.celda-acciones')).toBeNull();
      expect(boton('cdp', 'Registrar CDP')).toBeUndefined();
      expect(seccion('rp').textContent).toContain('No se registraron RP.');
    });
  });

  describe('suspensiones', () => {
    const enEjecucion = (cambios: Partial<Contrato> = {}) =>
      contrato({ estado: 'EN_EJECUCION', fechaSuscripcion: '2026-02-20', fechaInicio: '2026-03-01', ...cambios });
    const suspendido = () =>
      enEjecucion({ estado: 'SUSPENDIDO', suspensionVigente: suspension(1, { vigente: true, estadoAnterior: 'EN_EJECUCION' }) });
    const seccion = (selector: string) => raiz().querySelector(selector)!;
    const boton = (selector: string, texto: string) =>
      [...seccion(selector).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.includes(texto));
    const aviso = () => raiz().querySelector('app-aviso-suspension');

    it('con el contrato suspendido muestra el aviso y solo deja otrosíes, suspensiones y observaciones', async () => {
      await abrir(suspendido(), [], { suspensiones: [suspension(1, { vigente: true })] });
      const estado = raiz().querySelector('.cabecera .vri-estado')!;
      expect(estado.textContent!.trim()).toBe('Suspendido');
      expect(estado.className).toContain('vri-estado--suspendido');
      expect(aviso()!.textContent).toContain('Contrato suspendido del 01/04/2026 al 10/04/2026');
      expect(aviso()!.textContent).toContain('Motivo: Cierre del laboratorio');

      expect(campo<HTMLTextAreaElement>('c-objeto').disabled).toBe(true);
      expect(raiz().querySelector('.barra-acciones')).toBeNull();
      expect(raiz().textContent).toContain('Con el contrato suspendido los datos no se editan');
      expect(boton('app-seccion-polizas', 'Registrar póliza')).toBeUndefined();
      expect(boton('app-seccion-documentos-presupuestales', 'Registrar')).toBeUndefined();
      expect(boton('app-seccion-adiciones', 'Registrar adición')).toBeDefined();
      expect(boton('app-seccion-suspensiones', 'Registrar suspensión')).toBeDefined();
      expect(raiz().querySelector('.cabecera')!.textContent).toContain('Observaciones');
    });

    it('en ejecución no muestra aviso y el detalle sigue editable', async () => {
      await abrir(enEjecucion());
      expect(aviso()).toBeNull();
      expect(campo<HTMLTextAreaElement>('c-objeto').disabled).toBe(false);
      expect(boton('app-seccion-polizas', 'Registrar póliza')).toBeDefined();
      expect(boton('app-seccion-suspensiones', 'Registrar suspensión')).toBeDefined();
    });

    it('en trámite (sin fecha de inicio) no ofrece registrar suspensiones', async () => {
      await abrir();
      expect(boton('app-seccion-suspensiones', 'Registrar suspensión')).toBeUndefined();
      expect(seccion('app-seccion-suspensiones').textContent).toContain('Se puede suspender desde la fecha de inicio');
    });

    it('con la fecha de inicio aún por llegar dice desde cuándo se puede suspender', async () => {
      await abrir(enEjecucion({ estado: 'SUSCRITO', fechaInicio: '2099-01-15' }));
      expect(boton('app-seccion-suspensiones', 'Registrar suspensión')).toBeUndefined();
      expect(seccion('app-seccion-suspensiones').textContent).toContain('La ejecución empieza el 15/01/2099');
    });

    it('con la terminación por llegar se suspende, pero la suspensión termina antes', async () => {
      await abrir(enEjecucion({ fechaTerminacion: '2099-01-01' }));
      boton('app-seccion-suspensiones', 'Registrar suspensión')!.click();
      await estable();
      expect(campo<HTMLInputElement>('suspension-fin').getAttribute('max')).toBe('2098-12-31');
      await escribir('suspension-inicio', '2098-12-20');
      await escribir('suspension-fin', '2099-01-01');
      seccion('.suspensiones__formulario .btn-secundario').dispatchEvent(new Event('click'));
      await estable();
      expect(seccion('app-seccion-suspensiones').textContent).toContain(
        'Debe terminar antes de la terminación efectiva del contrato (01/01/2099).',
      );
      http.expectNone((r) => r.method === 'POST');
    });

    it('con la terminación ya cumplida no admite suspensiones', async () => {
      await abrir(enEjecucion({ estado: 'TERMINADO', fechaTerminacion: '2026-06-30' }));
      expect(boton('app-seccion-suspensiones', 'Registrar suspensión')).toBeUndefined();
      expect(seccion('app-seccion-suspensiones').textContent).toContain('El contrato terminó el 30/06/2026');
    });

    it('el abogado responsable registra suspensiones; otro abogado solo las consulta', async () => {
      TestBed.inject(UsuarioActualService).establecer(USUARIO_ABOGADO);
      await abrir(enEjecucion());
      expect(boton('app-seccion-suspensiones', 'Registrar suspensión')).toBeDefined();
    });

    it('un abogado que no es el responsable solo consulta', async () => {
      TestBed.inject(UsuarioActualService).establecer({ ...USUARIO_ABOGADO, abogadoId: 99 });
      await abrir(enEjecucion());
      expect(boton('app-seccion-suspensiones', 'Registrar suspensión')).toBeUndefined();
      expect(seccion('app-seccion-suspensiones').textContent).toContain(
        'Las suspensiones las registran el administrador y el abogado responsable',
      );
    });

    it('al registrar una suspensión que empieza hoy recarga el contrato y lo bloquea', async () => {
      await abrir(enEjecucion());
      boton('app-seccion-suspensiones', 'Registrar suspensión')!.click();
      await estable();
      await escribir('suspension-inicio', '2026-04-01');
      await escribir('suspension-fin', '2026-04-10');
      seccion('.suspensiones__formulario .btn-secundario').dispatchEvent(new Event('click'));
      await estable();
      http.expectOne((r) => r.method === 'POST' && r.url === `${url}/suspensiones`).flush(suspension(1, { vigente: true }));
      await estable();
      http.expectOne(url).flush(suspendido());
      http.expectOne(`${url}/suspensiones`).flush([suspension(1, { vigente: true })]);
      await estable();
      expect(aviso()!.textContent).toContain('Contrato suspendido del 01/04/2026 al 10/04/2026');
      expect(campo<HTMLTextAreaElement>('c-objeto').disabled).toBe(true);
    });

    it('si el backend responde que el contrato se suspendió (409 GC-0013), lo recarga', async () => {
      await abrir(enEjecucion());
      // Una póliza a medio registrar cuando llega el rechazo.
      boton('app-seccion-polizas', 'Registrar póliza')!.click();
      await estable();
      http.expectOne(`${api}/tipos-garantia`).flush(TIPOS_GARANTIA);
      http.expectOne(`${api}/riesgos-asegurados`).flush(RIESGOS_ASEGURADOS);
      await estable();
      expect(raiz().querySelector('.polizas__formulario')).not.toBeNull();
      TestBed.inject(ContratoSuspendidoService).avisar(7);
      http.expectOne(url).flush(suspendido());
      http.expectOne(`${url}/suspensiones`).flush([suspension(1, { vigente: true })]);
      await estable();
      expect(aviso()).not.toBeNull();
      expect(raiz().querySelector('.barra-acciones')).toBeNull();
      // El formulario abierto se cierra: el detalle ya no admite cambios.
      expect(raiz().querySelector('.polizas__formulario')).toBeNull();
      expect(boton('app-seccion-polizas', 'Registrar póliza')).toBeUndefined();
      // Otro contrato no lo recarga.
      TestBed.inject(ContratoSuspendidoService).avisar(8);
      http.expectNone(url);
    });

    it('al terminar la suspensión (borrarla) vuelve a habilitar el formulario', async () => {
      await abrir(suspendido(), [], { suspensiones: [suspension(1, { vigente: true })] });
      boton('app-seccion-suspensiones', 'Borrar')!.click();
      await estable();
      seccion('#modal-borrar-suspension .btn-primary').dispatchEvent(new Event('click'));
      await estable();
      http.expectOne((r) => r.method === 'DELETE' && r.url === `${url}/suspensiones/1`).flush(null);
      await estable();
      http.expectOne(url).flush(enEjecucion());
      http.expectOne(`${url}/suspensiones`).flush([]);
      await estable();
      expect(aviso()).toBeNull();
      expect(campo<HTMLTextAreaElement>('c-objeto').disabled).toBe(false);
      expect(raiz().querySelector('.barra-acciones')).not.toBeNull();
    });
  });
});
