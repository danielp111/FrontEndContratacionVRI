import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { CatalogoService } from './catalogo.service';

describe('CatalogoService', () => {
  const url = `${environment.apiUrl}/catalogos`;
  let servicio: CatalogoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(CatalogoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('usa el código del catálogo en la URL', () => {
    servicio.listar().subscribe();
    expect(http.expectOne(url).request.method).toBe('GET');

    servicio.actualizar('ASEGURADORA', { nombre: 'Aseguradoras', descripcion: null }).subscribe();
    const put = http.expectOne(`${url}/ASEGURADORA`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ nombre: 'Aseguradoras', descripcion: null });

    servicio.cambiarEstado('ASEGURADORA', false).subscribe();
    expect(http.expectOne(`${url}/ASEGURADORA/estado?activo=false`).request.method).toBe('PATCH');
  });

  it('llama a los ítems dentro del catálogo', () => {
    servicio.listarItems('TIPO_IDENTIFICACION').subscribe();
    http.expectOne(`${url}/TIPO_IDENTIFICACION/items`);

    servicio.crearItem('TIPO_IDENTIFICACION', { codigo: 'PA', codigoSireci: '5', nombre: 'PASAPORTE', orden: null }).subscribe();
    expect(http.expectOne(`${url}/TIPO_IDENTIFICACION/items`).request.method).toBe('POST');

    servicio.actualizarItem('TIPO_IDENTIFICACION', 3, { codigoSireci: '3', nombre: 'CÉDULA', orden: 1 }).subscribe();
    expect(http.expectOne(`${url}/TIPO_IDENTIFICACION/items/3`).request.method).toBe('PUT');

    servicio.cambiarEstadoItem('TIPO_IDENTIFICACION', 3, true).subscribe();
    http.expectOne(`${url}/TIPO_IDENTIFICACION/items/3/estado?activo=true`);
  });
});
