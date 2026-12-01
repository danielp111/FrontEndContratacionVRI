import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { ProyectoService } from './proyecto.service';

describe('ProyectoService', () => {
  const url = `${environment.apiUrl}/proyectos`;
  let servicio: ProyectoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(ProyectoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('envía solo los filtros con valor', () => {
    servicio.buscar({ id: ' 50 ', director: 'ruiz', activo: true, pagina: 1, tamanio: 20 }).subscribe();
    expect(http.expectOne(() => true).request.urlWithParams).toBe(
      `${url}?pagina=1&tamanio=20&id=50&director=ruiz&activo=true`,
    );
  });

  it('crea con el código en el cuerpo y edita con el código en la URL', () => {
    servicio.crear({ idProyecto: 5019, nombre: 'Agua', directorTerceroId: 7, bpin: null }).subscribe();
    const crear = http.expectOne(url);
    expect(crear.request.method).toBe('POST');
    expect(crear.request.body.idProyecto).toBe(5019);

    servicio.actualizar(5019, { nombre: 'Agua', directorTerceroId: 7, bpin: null }).subscribe();
    const actualizar = http.expectOne(`${url}/5019`);
    expect(actualizar.request.method).toBe('PUT');
    expect(actualizar.request.body).not.toHaveProperty('idProyecto');

    servicio.cambiarEstado(5019, false).subscribe();
    expect(http.expectOne(`${url}/5019/estado?activo=false`).request.method).toBe('PATCH');
  });
});
