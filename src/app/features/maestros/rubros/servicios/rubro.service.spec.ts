import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { RubroService } from './rubro.service';

describe('RubroService', () => {
  const url = `${environment.apiUrl}/rubros`;
  let servicio: RubroService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(RubroService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('busca paginado y solo envía texto y activo si vienen', () => {
    servicio.buscar({ pagina: 0, tamanio: 10 }).subscribe();
    http.expectOne(`${url}?pagina=0&tamanio=10`);

    servicio.buscar({ texto: '  1052 ', activo: false, pagina: 2, tamanio: 20 }).subscribe();
    http.expectOne(`${url}?pagina=2&tamanio=20&texto=1052&activo=false`);

    servicio.buscar({ texto: '   ', pagina: 0, tamanio: 10 }).subscribe();
    http.expectOne(`${url}?pagina=0&tamanio=10`);
  });

  it('crea, actualiza y cambia el estado', () => {
    servicio.crear({ codigo: '1052002', nombre: 'Museo' }).subscribe();
    expect(http.expectOne(url).request.method).toBe('POST');

    servicio.actualizar(4, { codigo: '1052002', nombre: 'Museo' }).subscribe();
    expect(http.expectOne(`${url}/4`).request.method).toBe('PUT');

    servicio.cambiarEstado(4, true).subscribe();
    expect(http.expectOne(`${url}/4/estado?activo=true`).request.method).toBe('PATCH');
  });
});
