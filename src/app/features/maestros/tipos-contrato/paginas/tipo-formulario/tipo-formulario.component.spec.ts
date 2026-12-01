import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { CONVENIO_MARCO, OPS_SERIE, PRACTICAS, consecutivo, serie, tipo } from '../datos-prueba';
import { TipoFormularioComponent } from './tipo-formulario.component';

describe('TipoFormularioComponent', () => {
  const api = environment.apiUrl;
  const anio = new Date().getFullYear();
  const INACTIVA = serie(9, '6.1-17.8', false);
  const TIPOS = [tipo(5, 'Aprendizaje', PRACTICAS), tipo(1, 'OPS', OPS_SERIE), tipo(2, 'Pasantía', PRACTICAS)];
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = <T extends HTMLElement>(id: string) => raiz().querySelector<T>(id)!;
  const error = (id: string) => raiz().querySelector(id)!.textContent!.trim();
  const opciones = () => [...campo<HTMLSelectElement>('#serie-tipo').options].map((o) => o.textContent!.trim());
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await harness.fixture.whenStable();
  };
  const elegirSerie = async (indice: number) => {
    const selector = campo<HTMLSelectElement>('#serie-tipo');
    selector.selectedIndex = indice;
    selector.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
  };

  async function abrir(url: string, tipoEditado?: ReturnType<typeof tipo>): Promise<void> {
    await harness.navigateByUrl(url);
    http.expectOne(`${api}/series-documentales`).flush([OPS_SERIE, CONVENIO_MARCO, PRACTICAS, INACTIVA]);
    http.expectOne(`${api}/tipos-contrato`).flush(tipoEditado ? [...TIPOS, tipoEditado] : TIPOS);
    if (tipoEditado) {
      http.expectOne(`${api}/tipos-contrato/${tipoEditado.id}`).flush(tipoEditado);
    }
    await harness.fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'catalogos/tipos-contrato', children: [] },
            { path: 'catalogos/tipos-contrato/nuevo', component: TipoFormularioComponent },
            { path: 'catalogos/tipos-contrato/:id/editar', component: TipoFormularioComponent },
          ],
          withComponentInputBinding(),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create();
  });

  afterEach(() => http.verify());

  it('ofrece solo series activas, en orden TRD y con los tipos que las usan', async () => {
    await abrir('/catalogos/tipos-contrato/nuevo');
    expect(opciones()).toEqual([
      'Elija una serie',
      '6.1-17.3 — Aprendizaje, Pasantía',
      '6.1-17.13 — OPS',
      '6.1-18.3 (convenio)',
    ]);
  });

  it('valida, muestra con quién comparte numeración y el siguiente número, y crea', async () => {
    await abrir('/catalogos/tipos-contrato/nuevo');
    await enviar();
    expect(error('#nombre-tipo-error')).toBe('Escriba el nombre del tipo de contrato.');
    expect(error('#serie-tipo-error')).toBe('Elija la serie documental del tipo.');

    campo<HTMLInputElement>('#nombre-tipo').value = ' Judicatura ';
    campo<HTMLInputElement>('#nombre-tipo').dispatchEvent(new Event('input'));
    await elegirSerie(1);
    http.expectOne(`${api}/series-documentales/3/consecutivos/${anio}`).flush(consecutivo(PRACTICAS, anio, 1));
    await harness.fixture.whenStable();
    const info = raiz().querySelector('.vista-previa')!.textContent!.replace(/\s+/g, ' ');
    expect(info).toContain('Comparte la numeración con: Aprendizaje, Pasantía');
    expect(info).toContain('será 6.1-17.3/002');

    await enviar();
    const peticion = http.expectOne(`${api}/tipos-contrato`);
    expect(peticion.request.body).toEqual({ nombre: 'Judicatura', serieId: 3 });
    peticion.flush(tipo(6, 'Judicatura', PRACTICAS));
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/catalogos/tipos-contrato');
    expect(TestBed.inject(NotificacionService).actual()?.texto).toBe('Se creó el tipo Judicatura en la serie 6.1-17.3.');
  });

  it('lleva el nombre repetido (409) al campo nombre', async () => {
    await abrir('/catalogos/tipos-contrato/nuevo');
    campo<HTMLInputElement>('#nombre-tipo').value = 'ops';
    campo<HTMLInputElement>('#nombre-tipo').dispatchEvent(new Event('input'));
    await elegirSerie(2);
    http.expectOne(`${api}/series-documentales/1/consecutivos/${anio}`).flush(consecutivo(OPS_SERIE, anio, 108));
    await enviar();
    http.expectOne(`${api}/tipos-contrato`).flush(
      { codigoError: 'GC-0003', mensaje: 'Ya existe el tipo de contrato ops', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await harness.fixture.whenStable();
    expect(error('#nombre-tipo-error')).toBe('Ya existe el tipo de contrato ops');
  });

  it('con contratos, el formulario queda de solo lectura y conserva la serie inactiva', async () => {
    const consignacion = tipo(4, 'Consignación', INACTIVA, true, false);
    await abrir('/catalogos/tipos-contrato/4/editar', consignacion);
    http.expectOne(`${api}/series-documentales/9/consecutivos/${anio}`).flush(consecutivo(INACTIVA, anio, 0));
    await harness.fixture.whenStable();
    expect(campo<HTMLInputElement>('#nombre-tipo').disabled).toBe(true);
    expect(campo<HTMLSelectElement>('#serie-tipo').disabled).toBe(true);
    expect(opciones()).toContain('6.1-17.8 — Consignación (inactiva)');
    expect(raiz().textContent).toContain('Este tipo ya tiene contratos');
    expect(raiz().querySelector('button[type="submit"]')).toBeNull();
  });
});
