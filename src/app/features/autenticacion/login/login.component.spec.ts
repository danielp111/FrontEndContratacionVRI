import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { AuthService } from '@core/autenticacion/auth.service';
import { GoogleOidcService } from '@core/autenticacion/google-oidc.service';
import { jwtDePrueba } from '@core/autenticacion/google-oidc.testing';
import { environment } from '@env/environment';

import { LoginComponent } from './login.component';

const CLIENTE = 'cliente-de-prueba.apps.googleusercontent.com';

describe('LoginComponent', () => {
  let fixture: ComponentFixture<LoginComponent>;
  let elemento: HTMLElement;
  let http: HttpTestingController;
  let clienteOriginal: string;

  /** Simula la vuelta de Google: deja en la URL el fragmento con el token. */
  function volverDeGoogle(reclamos: Record<string, unknown>, volver = '/inicio'): void {
    const url = new URL(TestBed.inject(GoogleOidcService).construirUrl(volver));
    const state = url.searchParams.get('state')!;
    const nonce = url.searchParams.get('nonce')!;
    const token = jwtDePrueba({
      iss: 'https://accounts.google.com',
      aud: CLIENTE,
      exp: Math.floor(Date.now() / 1000) + 3600,
      nonce,
      email_verified: true,
      ...reclamos,
    });
    history.replaceState(null, '', `/login#state=${state}&id_token=${token}`);
  }

  async function crear(): Promise<void> {
    fixture = TestBed.createComponent(LoginComponent);
    elemento = fixture.nativeElement;
    fixture.detectChanges();
    await fixture.whenStable();
  }

  const alerta = () => elemento.querySelector('.vri-alerta');

  beforeEach(() => {
    clienteOriginal = environment.google.clientId;
    environment.google.clientId = CLIENTE;
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    environment.google.clientId = clienteOriginal;
    sessionStorage.clear();
    history.replaceState(null, '', '/');
  });

  it('muestra un solo botón de Google y ningún campo de usuario o contraseña', async () => {
    await crear();
    expect(elemento.querySelector('h1')!.textContent).toContain('Inicio de sesión');
    expect(elemento.querySelector('.login__boton-google')!.textContent).toContain('Iniciar sesión con Google');
    expect(elemento.querySelectorAll('input').length).toBe(0);
    expect(elemento.textContent).toContain('Solo personal autorizado de la VRI con correo institucional @unicauca.edu.co');
    expect(elemento.textContent).toContain('Política de protección de datos personales');
  });

  it('rechaza una cuenta de otro dominio con un aviso claro y no llama al backend', async () => {
    volverDeGoogle({ email: 'ana@gmail.com' });
    await crear();

    expect(alerta()!.classList).toContain('vri-alerta--seguridad');
    expect(alerta()!.getAttribute('role')).toBe('alert');
    expect(alerta()!.textContent).toContain('La cuenta ana@gmail.com no pertenece a la Universidad del Cauca');
    // El token no queda en la barra de direcciones.
    expect(window.location.hash).toBe('');
    http.expectNone(`${environment.apiUrl}/auth/yo`);
  });

  it('pregunta al backend quién es con el token, guarda la sesión y vuelve a la ruta pedida', async () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    volverDeGoogle({ email: 'ana.perez@unicauca.edu.co', hd: 'unicauca.edu.co' }, '/catalogos/rubros');
    await crear();

    expect(elemento.textContent).toContain('Verificando su cuenta');
    const peticion = http.expectOne(`${environment.apiUrl}/auth/yo`);
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.headers.get('Authorization')!.split('.').length).toBe(3);
    peticion.flush({ id: 1, nombre: 'Ana Pérez', correo: 'ana.perez@unicauca.edu.co', rol: 'ABOGADO', abogadoId: 2 });
    await fixture.whenStable();

    expect(TestBed.inject(AuthService).haySesion()).toBe(true);
    expect(navegar).toHaveBeenCalledWith('/catalogos/rubros');
  });

  it('si el usuario no está registrado (403), avisa que no está habilitado con el mensaje del backend', async () => {
    volverDeGoogle({ email: 'ana.perez@unicauca.edu.co', hd: 'unicauca.edu.co' });
    await crear();
    const mensaje =
      'El correo ana.perez@unicauca.edu.co no está registrado en el sistema; solicite el acceso al administrador';
    http.expectOne(`${environment.apiUrl}/auth/yo`).flush(
      { codigoError: 'GC-0012', mensaje, codigoHttp: 403 },
      { status: 403, statusText: 'Forbidden' },
    );
    await fixture.whenStable();

    expect(alerta()!.textContent).toContain('Su cuenta no está habilitada en el sistema');
    expect(alerta()!.textContent).toContain(mensaje);
    expect(TestBed.inject(AuthService).haySesion()).toBe(false);
    expect(elemento.querySelector('.login__boton-google')).not.toBeNull();
  });

  it('si el backend no acepta el token (401), lo dice sin hablar de cuentas no habilitadas', async () => {
    volverDeGoogle({ email: 'ana.perez@unicauca.edu.co', hd: 'unicauca.edu.co' });
    await crear();
    http.expectOne(`${environment.apiUrl}/auth/yo`).flush(
      { codigoError: 'GC-0011', mensaje: 'El token no fue emitido para este sistema', codigoHttp: 401 },
      { status: 401, statusText: 'Unauthorized' },
    );
    await fixture.whenStable();

    expect(alerta()!.textContent).toContain('No se pudo validar su cuenta');
    expect(alerta()!.textContent).toContain('El token no fue emitido para este sistema');
    expect(alerta()!.textContent).not.toContain('no está habilitada');
  });

  it('sin client ID configurado, el botón avisa en lugar de ir a Google', async () => {
    environment.google.clientId = '';
    await crear();
    elemento.querySelector<HTMLButtonElement>('.login__boton-google')!.click();
    await fixture.whenStable();
    expect(alerta()!.textContent).toContain('aún no está configurado');
  });

});
