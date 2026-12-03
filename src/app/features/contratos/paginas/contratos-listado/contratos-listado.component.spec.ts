import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { UsuarioActual } from '@core/modelos/usuario-actual';
import { environment } from '@env/environment';
import { pagina } from '@features/terceros/paginas/datos-prueba';
import { esperarPeticion } from '@shared/utilidades/pruebas';

import { USUARIO_ABOGADO, USUARIO_ADMIN, fila } from '../../datos-prueba';
import { ContratosListadoComponent } from './contratos-listado.component';

describe('ContratosListadoComponent', () => {
  const api = environment.apiUrl;
  const url = `${api}/contratos`;
  let fixture: ComponentFixture<ContratosListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  async function crear(usuario: UsuarioActual): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer(usuario);
    fixture = TestBed.createComponent(ContratosListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(`${api}/tipos-contrato`).flush([]);
    if (usuario.rol === 'ADMIN') {
      http.expectOne(`${api}/abogados`).flush([]);
    }
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ContratosListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra los contratos con su estado, valor y observaciones pendientes', async () => {
    await crear(USUARIO_ADMIN);
    http.expectOne((r) => r.url === url && r.params.get('tamanio') === '10').flush(
      pagina(
        [
          fila(1, '6.1-17.13/024', {
            estado: 'EN_EJECUCION',
            contratistaNombre: 'LUIS RUIZ',
            valorFinal: 3664671516,
            observacionesPendientes: 2,
          }),
        ],
        1,
        10,
      ),
    );
    await fixture.whenStable();
    const filaTabla = elemento.querySelector('tbody tr')!.textContent!.replace(/\s+/g, ' ');
    expect(filaTabla).toContain('6.1-17.13/024');
    expect(filaTabla).toContain('En ejecución');
    expect(filaTabla).toContain('$3.664.671.516');
    expect(filaTabla).toContain('2 observaciones');
  });

  it('busca por número si el texto empieza por dígito y por objeto si no', async () => {
    await crear(USUARIO_ADMIN);
    http.expectOne((r) => r.url === url).flush(pagina([], 0, 10));
    const buscar = elemento.querySelector<HTMLInputElement>('#buscar-contrato')!;
    buscar.value = '24';
    buscar.dispatchEvent(new Event('input'));
    (await esperarPeticion(http, (r) => r.url === url && r.params.get('numero') === '24')).flush(pagina([], 0, 10));

    buscar.value = 'apoyo';
    buscar.dispatchEvent(new Event('input'));
    const peticion = await esperarPeticion(http, (r) => r.url === url && r.params.get('texto') === 'apoyo');
    expect(peticion.request.params.has('numero')).toBe(false);
    peticion.flush(pagina([], 0, 10));
  });

  it('el administrador no crea contratos: no tiene «Nuevo contrato» y filtra por abogado', async () => {
    await crear(USUARIO_ADMIN);
    http.expectOne((r) => r.url === url).flush(pagina([], 0, 10));
    await fixture.whenStable();
    expect(elemento.querySelector('h1')!.textContent).toContain('Contratos');
    expect(elemento.textContent).not.toContain('Nuevo contrato');
    expect(elemento.querySelector('#responsable-contrato')).not.toBeNull();
  });

  it('el abogado ve «Mis contratos» con «Nuevo contrato» y sin filtro ni columna de abogado', async () => {
    await crear(USUARIO_ABOGADO);
    http.expectOne((r) => r.url === url).flush(pagina([fila(1, '6.1-17.13/024')], 1, 10));
    await fixture.whenStable();
    expect(elemento.querySelector('h1')!.textContent!.replace(/\s+/g, ' ')).toContain('Mis contratos');
    expect(elemento.querySelector('a[href="/nuevo"]')!.textContent).toContain('Nuevo contrato');
    expect(elemento.querySelector('#responsable-contrato')).toBeNull();
    expect([...elemento.querySelectorAll('thead th')].map((th) => th.textContent!.trim())).not.toContain('Abogado');
  });
});
