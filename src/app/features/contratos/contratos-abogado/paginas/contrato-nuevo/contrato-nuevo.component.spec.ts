import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';
import { serie, tipo } from '@features/maestros/tipos-contrato/paginas/datos-prueba';

import { contrato } from '../../../datos-prueba';
import { ContratoNuevoComponent } from './contrato-nuevo.component';

describe('ContratoNuevoComponent (abogado)', () => {
  const api = environment.apiUrl;
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  const raiz = () => harness.routeNativeElement!;
  const campo = <T extends HTMLElement = HTMLInputElement>(id: string) => raiz().querySelector<T>(`#${id}`)!;
  const error = (id: string) => raiz().querySelector(`#${id}-error`)?.textContent!.trim() ?? '';
  const estable = () => harness.fixture.whenStable();
  const elegir = async (id: string, texto: string) => {
    const select = campo<HTMLSelectElement>(id);
    select.value = [...select.options].find((o) => o.textContent!.includes(texto))!.value;
    select.dispatchEvent(new Event('change'));
    await estable();
  };
  const enviar = async () => {
    raiz().querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await estable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'contratos/nuevo', component: ContratoNuevoComponent },
          { path: 'contratos/:id', children: [] },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UsuarioActualService).establecer({
      nombre: 'Ana Pérez',
      correo: 'ana@unicauca.edu.co',
      rol: 'ABOGADO',
      fotoUrl: null,
      abogadoId: 4,
    });
    harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/contratos/nuevo');
    http.expectOne(`${api}/tipos-contrato/activos`).flush([tipo(1, 'Prestación de servicios', serie(1, '6.1-17.13'))]);
    await estable();
  });

  afterEach(() => http.verify());

  it('valida los obligatorios, muestra el número que se asignará y crea el contrato', async () => {
    await enviar();
    expect(error('nuevo-tipo')).toBe('Elija el tipo de contrato.');
    expect(error('nuevo-objeto')).toBe('Escriba el objeto del contrato.');

    await elegir('nuevo-tipo', 'Prestación de servicios');
    const anio = new Date().getFullYear();
    http.expectOne(`${api}/series-documentales/1/consecutivos/${anio}`).flush({
      serieId: 1,
      serieCodigo: '6.1-17.13',
      anio,
      ultimoNumero: 23,
      siguienteNumero: '6.1-17.13/024',
    });
    await estable();
    expect(raiz().textContent).toContain('6.1-17.13/024');

    expect(campo('nuevo-responsable').value).toBe('Ana Pérez');
    campo<HTMLTextAreaElement>('nuevo-objeto').value = 'Apoyo a la gestión';
    campo('nuevo-objeto').dispatchEvent(new Event('input'));
    await enviar();
    const peticion = http.expectOne((r) => r.method === 'POST' && r.url === `${api}/contratos`);
    expect(peticion.request.body).toEqual({ tipoContratoId: 1, anio, responsableId: 4, objeto: 'Apoyo a la gestión' });
    peticion.flush(contrato());
    await estable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Se asignó el número 6.1-17.13/024');
    expect(TestBed.inject(Router).url).toBe('/contratos/7');
  });

  it('muestra el error del año junto a la vigencia', async () => {
    await elegir('nuevo-tipo', 'Prestación de servicios');
    http.expectOne((r) => r.url.includes('/consecutivos/')).flush({ siguienteNumero: '6.1-17.13/024' });
    campo<HTMLTextAreaElement>('nuevo-objeto').value = 'Objeto';
    campo('nuevo-objeto').dispatchEvent(new Event('input'));
    await enviar();
    http
      .expectOne((r) => r.method === 'POST')
      .flush(
        { codigoError: 'GC-0002', mensaje: 'Solo se pueden crear contratos de los años 2025 a 2026', codigoHttp: 400 },
        { status: 400, statusText: 'Bad Request' },
      );
    await estable();
    expect(error('nuevo-anio')).toContain('Solo se pueden crear contratos');
  });
});
