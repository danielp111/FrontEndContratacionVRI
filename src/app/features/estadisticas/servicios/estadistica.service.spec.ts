import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { rangoDelMes, textoMes, porcentaje } from '../modelos/estadistica';
import { EstadisticaService } from './estadistica.service';

describe('EstadisticaService', () => {
  const url = `${environment.apiUrl}/estadisticas/contratos`;
  let servicio: EstadisticaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(EstadisticaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide fuente y proyecto con la vigencia, o sin ella para todos los años', () => {
    servicio.porFuenteFinanciacion(2026).subscribe();
    servicio.porProyecto(null).subscribe();
    expect(http.expectOne(`${url}/por-fuente-financiacion?anio=2026`).request.method).toBe('GET');
    http.expectOne(`${url}/por-proyecto`);
  });

  it('pide por estado con el rango de suscripción y por terminación según el tipo de fecha', () => {
    servicio.porEstado('2026-01-01', '2026-12-31').subscribe();
    servicio.porTerminacion('pactada', '2026-12-01', '2026-12-31').subscribe();
    servicio.porTerminacion('real', '2026-12-01', '2026-12-31').subscribe();
    http.expectOne(`${url}/por-estado?suscripcionDesde=2026-01-01&suscripcionHasta=2026-12-31`);
    http.expectOne(`${url}/por-terminacion-pactada?desde=2026-12-01&hasta=2026-12-31`);
    http.expectOne(`${url}/por-terminacion?desde=2026-12-01&hasta=2026-12-31`);
  });

  it('arma el rango y el nombre del mes y calcula el porcentaje', () => {
    expect(rangoDelMes('2026-02')).toEqual({ desde: '2026-02-01', hasta: '2026-02-28' });
    expect(rangoDelMes('2028-02')).toEqual({ desde: '2028-02-01', hasta: '2028-02-29' });
    expect(rangoDelMes('2026-12')).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' });
    expect(textoMes('2026-12')).toBe('diciembre de 2026');
    expect(porcentaje(1, 3)).toBe(33);
    expect(porcentaje(0, 0)).toBe(0);
  });
});
