import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { DependenciaService } from './dependencia.service';

describe('DependenciaService', () => {
  const url = `${environment.apiUrl}/dependencias`;
  let servicio: DependenciaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(DependenciaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista todas sin parámetro y filtra por estado con activo=', () => {
    servicio.listar().subscribe();
    expect(http.expectOne(url).request.params.has('activo')).toBe(false);

    servicio.listar(true).subscribe();
    http.expectOne(`${url}?activo=true`);
  });

  it('crea con POST y actualiza con PUT enviando solo el nombre', () => {
    servicio.crear({ nombre: 'Rectoría' }).subscribe();
    const creacion = http.expectOne(url);
    expect(creacion.request.method).toBe('POST');
    expect(creacion.request.body).toEqual({ nombre: 'Rectoría' });

    servicio.actualizar(7, { nombre: 'Secretaría General' }).subscribe();
    const actualizacion = http.expectOne(`${url}/7`);
    expect(actualizacion.request.method).toBe('PUT');
    expect(actualizacion.request.body).toEqual({ nombre: 'Secretaría General' });
  });

  it('cambia el estado con PATCH /{id}/estado?activo=', () => {
    servicio.cambiarEstado(3, false).subscribe();
    const peticion = http.expectOne(`${url}/3/estado?activo=false`);
    expect(peticion.request.method).toBe('PATCH');
    expect(peticion.request.body).toBeNull();
  });
});
