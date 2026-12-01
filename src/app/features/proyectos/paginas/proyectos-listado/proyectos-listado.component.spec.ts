import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';
import { esperarPeticion } from '@shared/utilidades/pruebas';
import { pagina } from '@features/terceros/paginas/datos-prueba';

import { proyecto } from '../datos-prueba';
import { ProyectosListadoComponent } from './proyectos-listado.component';

describe('ProyectosListadoComponent', () => {
  const url = `${environment.apiUrl}/proyectos`;
  let fixture: ComponentFixture<ProyectosListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const pendiente = (): TestRequest => http.expectOne((r) => r.url === url);
  /** Petición que sale después de la espera del buscador. */
  const siguiente = () => esperarPeticion(http, (r) => r.url === url);

  async function iniciar(rol: Rol = 'ADMIN'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    fixture = TestBed.createComponent(ProyectosListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    const inicial = pendiente();
    expect(inicial.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=10`);
    inicial.flush(pagina([proyecto(5019, 'Agua potable', { bpin: '20230001' }), proyecto(5020, 'Energía solar')], 30, 10));
    await fixture.whenStable();
  }

  async function escribir(selector: string, valor: string): Promise<void> {
    const campo = elemento.querySelector<HTMLInputElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ProyectosListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra código, nombre, director y BPIN, con paginación', async () => {
    await iniciar();
    const primera = elemento.querySelector('tbody tr')!.textContent!.replace(/\s+/g, ' ');
    expect(primera).toContain('5019');
    expect(primera).toContain('Agua potable');
    expect(primera).toContain('Ana Muñoz');
    expect(primera).toContain('20230001');
    expect(elemento.querySelector('app-paginador')!.textContent).toContain('de 30 proyectos');
  });

  it('busca por código si son dígitos, por nombre si no, y por director', async () => {
    await iniciar();
    await escribir('#buscar-proyecto', '50');
    let peticion = await siguiente();
    expect(peticion.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=10&id=50`);
    peticion.flush(pagina([]));

    await escribir('#buscar-proyecto', 'agua');
    peticion = await siguiente();
    expect(peticion.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=10&nombre=agua`);
    peticion.flush(pagina([]));

    await escribir('#director-proyecto', 'muñoz');
    peticion = await siguiente();
    expect(peticion.request.urlWithParams).toBe(`${url}?pagina=0&tamanio=10&nombre=agua&director=mu%C3%B1oz`);
    peticion.flush(pagina([]));
    await fixture.whenStable();
    expect(elemento.querySelector('.sin-resultados')!.textContent).toContain('No hay proyectos que coincidan');
  });

  it('inactiva desde el interruptor y avisa', async () => {
    await iniciar();
    elemento.querySelector<HTMLInputElement>('#activo-proyecto-5019')!.click();
    http.expectOne(`${url}/5019/estado?activo=false`).flush(proyecto(5019, 'Agua potable', { activo: false }));
    await fixture.whenStable();
    expect(TestBed.inject(NotificacionService).actual()?.titulo).toBe('Proyecto inactivado');
    expect(elemento.querySelector('tbody tr')!.textContent).toContain('Inactivo');
  });

  it('el abogado puede crear, pero no editar ni cambiar el estado', async () => {
    await iniciar('ABOGADO');
    expect(elemento.textContent).toContain('Nuevo proyecto');
    expect(elemento.querySelector('[role="switch"]')).toBeNull();
    expect(elemento.querySelector('tbody a')!.getAttribute('aria-label')).toBe('Ver el proyecto 5019');
  });

  it('el vicerrector solo consulta', async () => {
    await iniciar('VICERRECTOR');
    expect(elemento.textContent).not.toContain('Nuevo proyecto');
  });
});
