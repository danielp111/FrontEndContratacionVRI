import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ContratoSuspendidoService } from '@core/eventos/contrato-suspendido.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';
import { USUARIO_ABOGADO, USUARIO_ADMIN, contrato, suspension } from '@features/contratos/datos-prueba';
import { Contrato, ResumenContrato } from '@features/contratos/modelos/contrato';

import { Pago } from '../../modelos/pago';
import { PagosContratoComponent } from './pagos-contrato.component';

const RESUMEN: ResumenContrato = {
  valorInicial: 600,
  adicionesValor: 0,
  valorFinal: 600,
  plazoDias: 90,
  adicionesDias: 0,
  plazoTotal: 90,
  tipoAdicion: 'SIN_ADICION',
  valorAnticipo: 0,
  pagosAcumulados: 200,
  pagosRegistrados: 1,
  numeroPagosPactados: 3,
  saldo: 400,
  valorDiario: 6.67,
  diasEjecutados: 30,
  avanceFisicoProgramado: 50,
  avanceFisicoReal: 33.33,
  avancePresupuestalProgramado: 50,
  avancePresupuestalReal: 33.33,
  fechaTerminacionEstimada: '2026-05-30',
  fechaTerminacionPactadaSugerida: '2026-05-30',
  semestreFinalizacion: '2026-1',
};

const enEjecucion = (cambios: Partial<Contrato> = {}) =>
  contrato({ estado: 'EN_EJECUCION', fechaSuscripcion: '2026-02-20', fechaInicio: '2026-03-01', numeroPagos: 3, resumen: RESUMEN, ...cambios });

const pago = (id: number, numero: number, valor: number, cambios: Partial<Pago> = {}): Pago => ({
  id,
  numero,
  valor,
  fecha: '2026-03-31',
  registradoPorId: 1,
  saldo: null,
  advertencias: [],
  ...cambios,
});

describe('PagosContratoComponent', () => {
  const url = `${environment.apiUrl}/contratos/7`;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = (id: string) => raiz().querySelector<HTMLInputElement>(`#${id}`)!;
  const error = (id: string) => raiz().querySelector(`#${id}-error`)?.textContent!.trim() ?? '';
  const estable = () => harness.fixture.whenStable();
  const escribir = async (id: string, valor: string) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event('input'));
    await estable();
  };
  const enviar = async () => {
    raiz().querySelector('.registro form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await estable();
  };
  const responder = async (c: Contrato, pagos: Pago[]) => {
    http.expectOne(url).flush(c);
    http.expectOne(`${url}/pagos`).flush(pagos);
    await estable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'pagos/:contratoId', component: PagosContratoComponent }], withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UsuarioActualService).establecer(USUARIO_ADMIN);
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/pagos/7');
  });

  afterEach(() => http.verify());

  it('muestra el resumen y la tabla con acumulado y saldo, y registra el siguiente pago', async () => {
    await responder(enEjecucion(), [pago(1, 1, 200)]);
    expect(raiz().querySelector('.cifra--destacada')!.textContent).toContain('$400');
    const celdas = [...raiz().querySelectorAll('tbody tr:first-child td')].map((td) => td.textContent!.trim());
    expect(celdas.slice(0, 5)).toEqual(['1', '31/03/2026', '$200', '$200', '$400']);
    expect(raiz().querySelector('#titulo-registro')!.textContent).toContain('Registrar el pago 2');

    await escribir('pago-valor', '200');
    await escribir('pago-fecha', '2026-04-30');
    await enviar();

    const peticion = http.expectOne((r) => r.method === 'POST' && r.url === `${url}/pagos`);
    expect(peticion.request.body).toEqual({ valor: 200, fecha: '2026-04-30' });
    peticion.flush(pago(2, 2, 200, { saldo: 200, advertencias: [] }));
    await estable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Se registró el pago 2');
    await responder(enEjecucion({ resumen: { ...RESUMEN, saldo: 200, pagosRegistrados: 2 } }), [pago(1, 1, 200), pago(2, 2, 200)]);
    expect(raiz().querySelectorAll('tbody tr').length).toBe(2);
  });

  it('no envía un pago que supera el saldo ni con fecha anterior al inicio', async () => {
    await responder(enEjecucion(), []);
    await escribir('pago-valor', '500');
    await escribir('pago-fecha', '2026-02-01');
    await enviar();
    expect(error('pago-valor')).toBe('Supera el saldo del contrato ($400).');
    expect(error('pago-fecha')).toBe('No puede ser anterior al inicio del contrato (01/03/2026).');
    http.expectNone((r) => r.method === 'POST');
  });

  it('no envía un pago con centavos', async () => {
    await responder(enEjecucion(), []);
    await escribir('pago-valor', '100.50');
    await escribir('pago-fecha', '2026-03-10');
    await enviar();
    expect(error('pago-valor')).toBe('Escriba el valor en pesos, sin centavos.');
    http.expectNone((r) => r.method === 'POST');
  });

  it('no envía un pago con fecha posterior al fin de la ejecución (terminación o estimada)', async () => {
    await responder(enEjecucion(), []);
    expect(campo('pago-fecha').getAttribute('max')).toBe('2026-05-30');
    await escribir('pago-valor', '100');
    await escribir('pago-fecha', '2026-05-31');
    await enviar();
    expect(error('pago-fecha')).toBe(
      'No puede ser posterior al fin de la ejecución (30/05/2026): el contrato ya cumplió su plazo.',
    );
    http.expectNone((r) => r.method === 'POST');
  });

  it('con fecha de terminación, el fin de la ejecución es esa fecha y avisa si ya pasó', async () => {
    await responder(enEjecucion({ estado: 'TERMINADO', fechaTerminacion: '2026-04-15' }), []);
    expect(campo('pago-fecha').getAttribute('max')).toBe('2026-04-15');
    expect(raiz().textContent).toContain('El contrato ya cumplió su tiempo de ejecución');
    await escribir('pago-valor', '100');
    await escribir('pago-fecha', '2026-04-16');
    await enviar();
    expect(error('pago-fecha')).toContain('(15/04/2026)');
    http.expectNone((r) => r.method === 'POST');
  });

  it('muestra junto al valor el rechazo del backend por saldo', async () => {
    await responder(enEjecucion(), []);
    await escribir('pago-valor', '100');
    await escribir('pago-fecha', '2026-03-15');
    await enviar();
    http
      .expectOne((r) => r.method === 'POST')
      .flush(
        { codigoError: 'GC-0002', mensaje: 'El saldo del contrato 6.1-17.13/024 quedaría negativo (-50)', codigoHttp: 400 },
        { status: 400, statusText: 'Bad Request' },
      );
    await estable();
    expect(error('pago-valor')).toContain('quedaría negativo');
  });

  it('solo el último pago se corrige o se borra, y borrar pide confirmación', async () => {
    await responder(enEjecucion(), [pago(1, 1, 100), pago(2, 2, 100)]);
    const filas = raiz().querySelectorAll('tbody tr');
    expect(filas[0].querySelector('button')).toBeNull();
    expect(filas[1].textContent).toContain('Corregir');

    raiz().querySelector<HTMLButtonElement>('button[aria-label="Borrar el pago 2"]')!.click();
    await estable();
    expect(raiz().querySelector('#modal-borrar-pago')!.textContent).toContain('$100');
    raiz().querySelector<HTMLButtonElement>('#modal-borrar-pago .btn-primary')!.click();
    await estable();
    http.expectOne((r) => r.method === 'DELETE' && r.url === `${url}/pagos/2`).flush(null);
    await estable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Se borró el pago 2');
    await responder(enEjecucion(), [pago(1, 1, 100)]);
  });

  it('con todos los pagos pactados no ofrece registrar otro, pero sí corregir el último', async () => {
    await responder(enEjecucion(), [pago(1, 1, 100), pago(2, 2, 100), pago(3, 3, 100)]);
    expect(raiz().querySelector('.sin-pago-nuevo')!.textContent).toContain(
      'Ya se registraron los 3 pagos pactados: el contrato no admite más pagos.',
    );
    expect(raiz().querySelector('.registro')).toBeNull();

    raiz().querySelector<HTMLButtonElement>('button[aria-label="Corregir el pago 3"]')!.click();
    await estable();
    expect(raiz().querySelector('#titulo-registro')!.textContent).toContain('Corregir el pago 3');
    expect(raiz().querySelector('.sin-pago-nuevo')).toBeNull();
    expect(raiz().querySelector('button[aria-label="Borrar el pago 3"]')).not.toBeNull();
  });

  it('con un único pago pactado ya registrado lo dice en singular', async () => {
    await responder(enEjecucion({ numeroPagos: 1 }), [pago(1, 1, 100)]);
    expect(raiz().querySelector('.sin-pago-nuevo')!.textContent).toContain('Ya se registró el único pago pactado');
  });

  it('sin número de pagos pactados (nulo o 0) no ofrece registrar pagos', async () => {
    await responder(enEjecucion({ numeroPagos: null }), []);
    expect(raiz().querySelector('.sin-pago-nuevo')!.textContent).toContain(
      'Registre el número de pagos pactados en el contrato',
    );
    expect(raiz().querySelector('.registro')).toBeNull();

    TestBed.inject(ContratoSuspendidoService).avisar(7);
    await responder(enEjecucion({ numeroPagos: 0 }), []);
    expect(raiz().querySelector('.sin-pago-nuevo')!.textContent).toContain('Registre el número de pagos pactados');
    expect(raiz().querySelector('.registro')).toBeNull();
  });

  it('con el contrato liquidado no ofrece registrar, corregir ni borrar pagos', async () => {
    await responder(
      enEjecucion({ estado: 'LIQUIDADO', fechaTerminacion: '2026-05-30', fechaActaFinal: '2026-06-15' }),
      [pago(1, 1, 100), pago(2, 2, 100)],
    );
    expect(raiz().textContent).toContain('El contrato está liquidado');
    expect(raiz().querySelectorAll('tbody tr').length).toBe(2);
    expect(raiz().querySelector('.registro')).toBeNull();
    expect(raiz().querySelector('.sin-pago-nuevo')).toBeNull();
    expect(raiz().querySelector('tbody button')).toBeNull();
  });

  it('con el acta final registrada pero aún por llegar corrige el último pago y no lo borra', async () => {
    await responder(
      enEjecucion({ estado: 'TERMINADO', fechaTerminacion: '2026-05-30', fechaActaFinal: '2099-01-15' }),
      [pago(1, 1, 100), pago(2, 2, 100), pago(3, 3, 100)],
    );
    expect(raiz().querySelector('button[aria-label="Corregir el pago 3"]')).not.toBeNull();
    expect(raiz().querySelector('button[aria-label="Borrar el pago 3"]')).toBeNull();
  });

  it('sin fecha de inicio no ofrece registrar pagos', async () => {
    await responder(contrato({ resumen: null }), []);
    expect(raiz().textContent).toContain('El contrato aún no tiene fecha de inicio');
    expect(raiz().querySelector('.registro')).toBeNull();
  });

  it('el abogado consulta los pagos, pero no los registra, corrige ni borra', async () => {
    TestBed.inject(UsuarioActualService).establecer(USUARIO_ABOGADO);
    await responder(enEjecucion(), [pago(1, 1, 100), pago(2, 2, 100)]);
    expect(raiz().querySelectorAll('tbody tr').length).toBe(2);
    expect(raiz().textContent).toContain('Los pagos los registra el administrador');
    expect(raiz().querySelector('.registro')).toBeNull();
    expect(raiz().querySelector('tbody button')).toBeNull();
  });

  it('con el contrato suspendido muestra el aviso y no ofrece registrar, corregir ni borrar pagos', async () => {
    await responder(
      enEjecucion({ estado: 'SUSPENDIDO', suspensionVigente: suspension(1, { vigente: true }) }),
      [pago(1, 1, 100), pago(2, 2, 100)],
    );
    expect(raiz().querySelector('app-aviso-suspension')!.textContent).toContain('Contrato suspendido del 01/04/2026 al 10/04/2026');
    expect(raiz().querySelectorAll('tbody tr').length).toBe(2);
    expect(raiz().querySelector('.registro')).toBeNull();
    expect(raiz().querySelector('tbody button')).toBeNull();
  });

  it('si el backend rechaza el pago porque el contrato se suspendió, recarga la pantalla', async () => {
    await responder(enEjecucion(), []);
    TestBed.inject(ContratoSuspendidoService).avisar(7);
    await responder(enEjecucion({ estado: 'SUSPENDIDO', suspensionVigente: suspension(1, { vigente: true }) }), []);
    expect(raiz().querySelector('app-aviso-suspension')).not.toBeNull();
    expect(raiz().querySelector('.registro')).toBeNull();
  });
});

