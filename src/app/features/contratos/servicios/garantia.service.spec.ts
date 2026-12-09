import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { RIESGOS_ASEGURADOS, TIPOS_GARANTIA } from '../datos-prueba';
import { OpcionSireci } from '../modelos/contrato';
import { GarantiaService } from './garantia.service';

describe('GarantiaService', () => {
  const api = environment.apiUrl;
  let servicio: GarantiaService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(GarantiaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lee los tipos de garantía y los riesgos asegurados con GET', () => {
    let tipos: OpcionSireci[] = [];
    let riesgos: OpcionSireci[] = [];
    servicio.tiposGarantia().subscribe((l) => (tipos = l));
    servicio.riesgosAsegurados().subscribe((l) => (riesgos = l));

    const pTipos = http.expectOne(`${api}/tipos-garantia`);
    const pRiesgos = http.expectOne(`${api}/riesgos-asegurados`);
    expect(pTipos.request.method).toBe('GET');
    expect(pRiesgos.request.method).toBe('GET');
    pTipos.flush(TIPOS_GARANTIA);
    pRiesgos.flush(RIESGOS_ASEGURADOS);

    expect(tipos).toEqual(TIPOS_GARANTIA);
    // Los textos llegan intactos, con sus espacios dobles.
    expect(riesgos.find((r) => r.codigo === 43)!.etiqueta).toBe(
      '43 CUMPLIM+ BUEN MANEJO_CORRECTA INVER  DL ANTICIPO',
    );
  });

  it('pide cada lista una sola vez y la reutiliza', () => {
    servicio.riesgosAsegurados().subscribe();
    http.expectOne(`${api}/riesgos-asegurados`).flush(RIESGOS_ASEGURADOS);

    let segunda: OpcionSireci[] = [];
    servicio.riesgosAsegurados().subscribe((l) => (segunda = l));
    servicio.tiposGarantia().subscribe();
    servicio.tiposGarantia().subscribe();
    http.expectNone(`${api}/riesgos-asegurados`);
    http.expectOne(`${api}/tipos-garantia`).flush(TIPOS_GARANTIA);
    expect(segunda).toHaveLength(RIESGOS_ASEGURADOS.length);
  });

  it('si la petición falla no la guarda y la siguiente vuelve a pedirla', () => {
    let error: unknown = null;
    servicio.tiposGarantia().subscribe({ error: (e: unknown) => (error = e) });
    http.expectOne(`${api}/tipos-garantia`).flush(null, { status: 500, statusText: 'Error' });
    expect(error).not.toBeNull();

    let tipos: OpcionSireci[] = [];
    servicio.tiposGarantia().subscribe((l) => (tipos = l));
    http.expectOne(`${api}/tipos-garantia`).flush(TIPOS_GARANTIA);
    expect(tipos).toEqual(TIPOS_GARANTIA);
  });
});
