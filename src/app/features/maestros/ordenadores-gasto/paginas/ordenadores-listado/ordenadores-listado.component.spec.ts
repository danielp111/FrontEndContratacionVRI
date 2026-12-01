import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { Rol } from '@core/modelos/rol';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { HURTADO, INACTIVO, PINO, TOLEDO, periodo } from '../datos-prueba';
import { OrdenadoresListadoComponent } from './ordenadores-listado.component';

describe('OrdenadoresListadoComponent', () => {
  const url = `${environment.apiUrl}/ordenadores-gasto`;
  let fixture: ComponentFixture<OrdenadoresListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const nombres = () => [...elemento.querySelectorAll('tbody .nombre')].map((c) => c.textContent!.trim());

  async function iniciar(rol: Rol = 'ADMIN'): Promise<void> {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol, fotoUrl: null });
    fixture = TestBed.createComponent(OrdenadoresListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(url).flush([HURTADO, INACTIVO, PINO, TOLEDO]);
    await fixture.whenStable();
  }

  async function cambiar(selector: string, valor: string, evento = 'input'): Promise<void> {
    const campo = elemento.querySelector<HTMLInputElement | HTMLSelectElement>(selector)!;
    campo.value = valor;
    campo.dispatchEvent(new Event(evento));
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [OrdenadoresListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('muestra cargo, delegación y periodo', async () => {
    await iniciar();
    expect(nombres()).toEqual(['DEIBAR RENE HURTADO HERRERA', 'ANA PRUEBA', 'FRANCISCO JOSE PINO CORREA', 'ALEJANDRO TOLEDO TOVAR']);
    const toledo = elemento.querySelectorAll('tbody tr')[3].textContent!.replace(/\s+/g, ' ');
    expect(toledo).toContain('Por delegación');
    expect(toledo).toContain('15/01/2025 – 30/06/2025');
    expect(toledo).toContain('Cerrado');
  });

  it('filtra por texto sin tildes y por quién podía firmar en una fecha', async () => {
    await iniciar();
    await cambiar('#buscar-ordenador', 'hurtádo');
    expect(nombres()).toEqual(['DEIBAR RENE HURTADO HERRERA']);
    await cambiar('#buscar-ordenador', '(e)');
    expect(nombres()).toEqual(['ALEJANDRO TOLEDO TOVAR']);

    await cambiar('#buscar-ordenador', '');
    await cambiar('#fecha-ordenador', '2025-03-01');
    expect(nombres()).toEqual(['ALEJANDRO TOLEDO TOVAR']);

    await cambiar('#fecha-ordenador', '2024-03-01');
    expect(elemento.querySelector('.sin-resultados')!.textContent).toContain('Nadie puede firmar el 01/03/2024');

    await cambiar('#fecha-ordenador', '');
    await cambiar('#estado-ordenador', 'inactivos', 'change');
    expect(nombres()).toEqual(['ANA PRUEBA']);
  });

  it('si activar choca con otro periodo (409), avisa y deja el interruptor como estaba', async () => {
    await iniciar();
    const interruptor = elemento.querySelector<HTMLInputElement>(`#activo-ordenador-${INACTIVO.id}`)!;
    interruptor.click();
    http.expectOne(`${url}/${INACTIVO.id}/estado?activo=true`).flush(
      { codigoError: 'GC-0003', mensaje: 'ANA PRUEBA ya tiene un periodo activo como Rectora que se cruza', codigoHttp: 409 },
      { status: 409, statusText: 'Conflict' },
    );
    await fixture.whenStable();
    expect(interruptor.checked).toBe(false);
    const aviso = TestBed.inject(NotificacionService).actual();
    expect(aviso?.tipo).toBe('error');
    expect(aviso?.texto).toContain('se cruza');
  });

  it('pagina en el navegador de a 10 y vuelve a la primera página al filtrar', async () => {
    TestBed.inject(UsuarioActualService).establecer({ nombre: 'Prueba', correo: 'p@unicauca.edu.co', rol: 'ADMIN', fotoUrl: null });
    fixture = TestBed.createComponent(OrdenadoresListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    const muchos = Array.from({ length: 12 }, (_, i) => periodo(i + 1, { nombre: `PERSONA ${String(i + 1).padStart(2, '0')}` }));
    http.expectOne(url).flush(muchos);
    await fixture.whenStable();
    expect(nombres().length).toBe(10);
    expect(elemento.querySelector('app-paginador')!.textContent).toContain('Mostrando 1 a 10 de 12 periodos');

    elemento.querySelector<HTMLButtonElement>('app-paginador [aria-label="Paginación"] li:last-child button')!.click();
    await fixture.whenStable();
    expect(nombres()).toEqual(['PERSONA 11', 'PERSONA 12']);

    await cambiar('#buscar-ordenador', 'persona');
    expect(nombres().length).toBe(10);
    expect(elemento.querySelector('app-paginador')!.textContent).toContain('Mostrando 1 a 10 de 12 periodos');
  });

  it('a un rol distinto de ADMIN solo le deja consultar', async () => {
    await iniciar('ABOGADO');
    expect(elemento.textContent).not.toContain('Nuevo periodo');
    expect(elemento.querySelector('[role="switch"]')).toBeNull();
  });
});
