import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { ClaseContratoService } from './clase-contrato.service';

describe('ClaseContratoService', () => {
  const url = `${environment.apiUrl}/clases-contrato`;
  let servicio: ClaseContratoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(ClaseContratoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista, crea, actualiza el nombre y cambia el estado', () => {
    servicio.listar().subscribe();
    expect(http.expectOne(url).request.method).toBe('GET');

    servicio.crear({ ambito: 'CONTRATO', codigoSireci: 31, nombre: 'NUEVA' }).subscribe();
    expect(http.expectOne(url).request.method).toBe('POST');

    servicio.actualizar(5, { nombre: 'COMPRAVENTA' }).subscribe();
    const put = http.expectOne(`${url}/5`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ nombre: 'COMPRAVENTA' });

    servicio.cambiarEstado(5, false).subscribe();
    expect(http.expectOne(`${url}/5/estado?activo=false`).request.method).toBe('PATCH');
  });
});
