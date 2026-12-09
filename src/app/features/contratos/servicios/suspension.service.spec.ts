import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { Suspension } from '../modelos/suspension';
import { SuspensionService } from './suspension.service';

const SUSPENSION: Suspension = {
  id: 3,
  contratoId: 7,
  fechaInicio: '2026-04-01',
  fechaFin: '2026-04-10',
  dias: 10,
  motivo: 'Cierre de laboratorio',
  estadoAnterior: null,
  vigente: false,
  registradaEn: '2026-03-25T10:00:00',
  registradaPor: 1,
};

describe('SuspensionService', () => {
  const url = `${environment.apiUrl}/contratos/7/suspensiones`;
  let servicio: SuspensionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(SuspensionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista las suspensiones del contrato', () => {
    let recibidas: Suspension[] = [];
    servicio.listar(7).subscribe((lista) => (recibidas = lista));
    const peticion = http.expectOne(url);
    expect(peticion.request.method).toBe('GET');
    peticion.flush([SUSPENSION]);
    expect(recibidas).toEqual([SUSPENSION]);
  });

  it('crea, corrige y borra con las rutas y el cuerpo del backend', () => {
    const cuerpo = { fechaInicio: '2026-04-01', fechaFin: '2026-04-10', motivo: null };
    servicio.crear(7, cuerpo).subscribe();
    const crear = http.expectOne(url);
    expect(crear.request.method).toBe('POST');
    expect(crear.request.body).toEqual(cuerpo);
    crear.flush(SUSPENSION);

    servicio.actualizar(7, 3, cuerpo).subscribe();
    const actualizar = http.expectOne(`${url}/3`);
    expect(actualizar.request.method).toBe('PUT');
    expect(actualizar.request.body).toEqual(cuerpo);
    actualizar.flush(SUSPENSION);

    servicio.eliminar(7, 3).subscribe();
    const eliminar = http.expectOne(`${url}/3`);
    expect(eliminar.request.method).toBe('DELETE');
    eliminar.flush(null, { status: 204, statusText: 'No Content' });
  });
});
