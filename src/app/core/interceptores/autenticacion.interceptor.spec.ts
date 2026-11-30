import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { AuthService } from '@core/autenticacion/auth.service';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { autenticacionInterceptor } from './autenticacion.interceptor';

describe('autenticacionInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: { token: () => string | null; haySesion: () => boolean; cerrarSesion: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    auth = { token: () => 'jwt', haySesion: () => true, cerrarSesion: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        provideHttpClient(withInterceptors([autenticacionInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('agrega el token solo a la API del sistema', () => {
    http.get(`${environment.apiUrl}/rubros`).subscribe();
    expect(backend.expectOne(`${environment.apiUrl}/rubros`).request.headers.get('Authorization')).toBe('Bearer jwt');

    http.get('https://otro-sitio.com/datos').subscribe();
    expect(backend.expectOne('https://otro-sitio.com/datos').request.headers.has('Authorization')).toBe(false);
  });

  it('no reemplaza el token que ya trae la petición (el login envía el ID token recién recibido)', () => {
    http.get(`${environment.apiUrl}/auth/yo`, { headers: { Authorization: 'Bearer id-token-nuevo' } }).subscribe();
    expect(backend.expectOne(`${environment.apiUrl}/auth/yo`).request.headers.get('Authorization')).toBe(
      'Bearer id-token-nuevo',
    );
  });

  it('un 401 sin sesión abierta (durante el login) no cierra nada', () => {
    auth.haySesion = () => false;
    http.get(`${environment.apiUrl}/auth/yo`).subscribe({ error: () => undefined });
    backend.expectOne(`${environment.apiUrl}/auth/yo`).flush(null, { status: 401, statusText: 'Unauthorized' });
    expect(auth.cerrarSesion).not.toHaveBeenCalled();
  });

  it('con un 401 cierra la sesión y avisa', () => {
    http.get(`${environment.apiUrl}/rubros`).subscribe({ error: () => undefined });
    backend.expectOne(`${environment.apiUrl}/rubros`).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(auth.cerrarSesion).toHaveBeenCalled();
    expect(TestBed.inject(NotificacionService).actual()).toMatchObject({ tipo: 'seguridad', titulo: 'Su sesión terminó' });
  });

  it('otros errores no cierran la sesión', () => {
    http.get(`${environment.apiUrl}/rubros`).subscribe({ error: () => undefined });
    backend.expectOne(`${environment.apiUrl}/rubros`).flush(null, { status: 403, statusText: 'Forbidden' });
    expect(auth.cerrarSesion).not.toHaveBeenCalled();
  });
});
