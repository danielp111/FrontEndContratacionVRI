import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { TipoContratoService } from './tipo-contrato.service';

describe('TipoContratoService', () => {
  const series = `${environment.apiUrl}/series-documentales`;
  const tipos = `${environment.apiUrl}/tipos-contrato`;
  let servicio: TipoContratoService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(TipoContratoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta los consecutivos de todas las series en una sola petición', () => {
    servicio.listarConsecutivos(2026).subscribe();
    expect(http.expectOne(`${series}/consecutivos/2026`).request.method).toBe('GET');

    servicio.consultarConsecutivo(1, 2025).subscribe();
    http.expectOne(`${series}/1/consecutivos/2025`);
  });

  it('crea, actualiza y cambia el estado de series y tipos', () => {
    servicio.crearSerie({ codigo: '6.1-17.18' }).subscribe();
    expect(http.expectOne(series).request.body).toEqual({ codigo: '6.1-17.18' });
    servicio.cambiarEstadoSerie(4, false).subscribe();
    expect(http.expectOne(`${series}/4/estado?activo=false`).request.method).toBe('PATCH');

    servicio.actualizarTipo(2, { nombre: 'Pasantía', serieId: 3 }).subscribe();
    const put = http.expectOne(`${tipos}/2`);
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual({ nombre: 'Pasantía', serieId: 3 });
    servicio.cambiarEstadoTipo(2, true).subscribe();
    http.expectOne(`${tipos}/2/estado?activo=true`);
  });
});
