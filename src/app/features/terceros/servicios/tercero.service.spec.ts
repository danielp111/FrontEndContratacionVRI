import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { TerceroService } from './tercero.service';

describe('TerceroService', () => {
  const url = `${environment.apiUrl}/terceros`;
  let servicio: TerceroService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(TerceroService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envía solo los filtros con valor', () => {
    servicio.buscar({ pagina: 0, tamanio: 20 }).subscribe();
    expect(http.expectOne(() => true).request.urlWithParams).toBe(`${url}?pagina=0&tamanio=20`);

    servicio.buscar({ documento: ' 1061 ', naturaleza: 'NATURAL', activo: false, pagina: 2, tamanio: 50 }).subscribe();
    expect(http.expectOne(() => true).request.urlWithParams).toBe(
      `${url}?pagina=2&tamanio=50&documento=1061&naturaleza=NATURAL&activo=false`,
    );

    servicio.buscar({ nombre: 'ana', pagina: 0, tamanio: 8 }).subscribe();
    expect(http.expectOne(() => true).request.urlWithParams).toBe(`${url}?pagina=0&tamanio=8&nombre=ana`);
  });

  it('usa el endpoint de cada naturaleza para crear y editar', () => {
    servicio.crearNatural({} as never).subscribe();
    expect(http.expectOne(`${url}/naturales`).request.method).toBe('POST');
    servicio.crearJuridica({} as never).subscribe();
    expect(http.expectOne(`${url}/juridicas`).request.method).toBe('POST');
    servicio.actualizarNatural(3, {} as never).subscribe();
    expect(http.expectOne(`${url}/naturales/3`).request.method).toBe('PUT');
    servicio.actualizarJuridica(4, {} as never).subscribe();
    expect(http.expectOne(`${url}/juridicas/4`).request.method).toBe('PUT');
    servicio.cambiarEstado(5, false).subscribe();
    expect(http.expectOne(`${url}/5/estado?activo=false`).request.method).toBe('PATCH');
  });
});
