import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ContratoSuspendidoService } from '@core/eventos/contrato-suspendido.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { contratoSuspendidoInterceptor } from './contrato-suspendido.interceptor';

describe('contratoSuspendidoInterceptor', () => {
  const api = environment.apiUrl;
  let http: HttpClient;
  let backend: HttpTestingController;
  let rechazados: number[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([contratoSuspendidoInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    rechazados = [];
    TestBed.inject(ContratoSuspendidoService).rechazado$.subscribe((id) => rechazados.push(id));
  });

  afterEach(() => backend.verify());

  it('con un 409 GC-0013 avisa, emite el id del contrato y deja pasar el error', () => {
    let recibido: unknown = null;
    http.post(`${api}/contratos/7/polizas`, {}).subscribe({ error: (e: unknown) => (recibido = e) });
    backend
      .expectOne(`${api}/contratos/7/polizas`)
      .flush(
        { codigoError: 'GC-0013', mensaje: 'El contrato 6.1-17.13/024 está suspendido', codigoHttp: 409 },
        { status: 409, statusText: 'Conflict' },
      );
    expect(recibido).not.toBeNull();
    expect(rechazados).toEqual([7]);
    expect(TestBed.inject(NotificacionService).actual()).toMatchObject({
      tipo: 'advertencia',
      titulo: 'El contrato está suspendido',
    });
  });

  it('también reconoce la ruta del contrato sin subrecurso (PUT del contrato)', () => {
    http.put(`${api}/contratos/12`, {}).subscribe({ error: () => undefined });
    backend
      .expectOne(`${api}/contratos/12`)
      .flush({ codigoError: 'GC-0013', mensaje: 'Suspendido', codigoHttp: 409 }, { status: 409, statusText: 'Conflict' });
    expect(rechazados).toEqual([12]);
  });

  it('otros 409 (duplicados, suspensiones cruzadas) no avisan', () => {
    http.post(`${api}/contratos/7/suspensiones`, {}).subscribe({ error: () => undefined });
    backend
      .expectOne(`${api}/contratos/7/suspensiones`)
      .flush({ codigoError: 'GC-0003', mensaje: 'Se cruza', codigoHttp: 409 }, { status: 409, statusText: 'Conflict' });
    expect(rechazados).toEqual([]);
    expect(TestBed.inject(NotificacionService).actual()).toBeNull();
  });
});
