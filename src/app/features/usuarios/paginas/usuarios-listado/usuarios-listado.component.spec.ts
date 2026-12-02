import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { cuenta } from '../datos-prueba';
import { UsuariosListadoComponent } from './usuarios-listado.component';

describe('UsuariosListadoComponent', () => {
  const url = `${environment.apiUrl}/usuarios`;
  let fixture: ComponentFixture<UsuariosListadoComponent>;
  let http: HttpTestingController;
  let elemento: HTMLElement;

  const filas = () => [...elemento.querySelectorAll('tbody tr')].map((f) => f.textContent!.replace(/\s+/g, ' ').trim());

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [UsuariosListadoComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(UsuarioActualService).establecer({ id: 1, nombre: 'Admin', correo: 'admin@unicauca.edu.co', rol: 'ADMIN', fotoUrl: null });
    fixture = TestBed.createComponent(UsuariosListadoComponent);
    elemento = fixture.nativeElement;
    await fixture.whenStable();
    http.expectOne(url).flush([
      cuenta(1, 'Admin', 'ADMIN', { vinculadoConGoogle: true }),
      cuenta(2, 'Ana Pérez', 'ABOGADO'),
      cuenta(3, 'Francisco Pino', 'VICERRECTOR', { activo: false }),
    ]);
    await fixture.whenStable();
  });

  afterEach(() => http.verify());

  it('muestra rol e ingreso con Google, y marca la cuenta propia sin interruptor', () => {
    expect(filas()[0]).toContain('Usted');
    expect(filas()[0]).toContain('Ya ingresó');
    expect(filas()[1]).toContain('Abogado');
    expect(filas()[1]).toContain('Pendiente del primer ingreso');
    expect(elemento.querySelector('#activo-usuario-1')).toBeNull();
    expect(elemento.querySelector('#activo-usuario-2')).not.toBeNull();
  });

  it('filtra por rol y por texto', async () => {
    const rol = elemento.querySelector<HTMLSelectElement>('#rol-usuario')!;
    rol.value = 'ABOGADO';
    rol.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(filas().length).toBe(1);
    expect(filas()[0]).toContain('Ana Pérez');

    rol.value = 'todos';
    rol.dispatchEvent(new Event('change'));
    const texto = elemento.querySelector<HTMLInputElement>('#buscar-usuario')!;
    texto.value = 'pino';
    texto.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(filas().length).toBe(1);
    expect(filas()[0]).toContain('Francisco Pino');
  });

  it('activa una cuenta y avisa que ya puede iniciar sesión', async () => {
    elemento.querySelector<HTMLInputElement>('#activo-usuario-3')!.click();
    http.expectOne(`${url}/3/estado?activo=true`).flush(cuenta(3, 'Francisco Pino', 'VICERRECTOR'));
    await fixture.whenStable();
    expect(TestBed.inject(NotificacionService).actual()?.texto).toContain('puede volver a iniciar sesión');
  });
});
