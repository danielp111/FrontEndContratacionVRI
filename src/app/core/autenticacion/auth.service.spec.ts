import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { UsuarioAutenticado } from '@core/modelos/sesion';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { AuthService } from './auth.service';
import { ReclamosGoogle } from './google-oidc.service';
import { UsuarioActualService } from './usuario-actual.service';

const YO: UsuarioAutenticado = {
  id: 7,
  nombre: 'Ana Pérez',
  correo: 'ana.perez@unicauca.edu.co',
  rol: 'ABOGADO',
  abogadoId: 3,
};

const VENCE = Date.UTC(2099, 0, 1);
const RECLAMOS = { exp: VENCE / 1000, picture: 'https://foto' } as ReclamosGoogle;

describe('AuthService', () => {
  let http: HttpTestingController;

  function crear(): AuthService {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    return TestBed.inject(AuthService);
  }

  beforeEach(() => sessionStorage.clear());
  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  it('pregunta al backend quién es con el ID token y guarda la sesión con ese token', () => {
    const auth = crear();
    auth.iniciarConGoogle('id-token-google', RECLAMOS).subscribe();

    const peticion = http.expectOne(`${environment.apiUrl}/auth/yo`);
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.headers.get('Authorization')).toBe('Bearer id-token-google');
    peticion.flush(YO);

    expect(auth.haySesion()).toBe(true);
    // El backend no emite token propio: la sesión usa el ID token de Google y vence con él.
    expect(auth.token()).toBe('id-token-google');
    expect(auth.sesion()?.expiraEn).toBe(VENCE);
    expect(auth.sesion()?.usuario.abogadoId).toBe(3);
    expect(TestBed.inject(UsuarioActualService).usuario()).toEqual({
      id: YO.id,
      abogadoId: 3,
      nombre: 'Ana Pérez',
      correo: 'ana.perez@unicauca.edu.co',
      rol: 'ABOGADO',
      fotoUrl: 'https://foto',
    });
  });

  it('si el backend rechaza la cuenta (403) no guarda nada', () => {
    const auth = crear();
    auth.iniciarConGoogle('id', RECLAMOS).subscribe({ error: () => undefined });
    http.expectOne(`${environment.apiUrl}/auth/yo`).flush(
      { codigoError: 'GC-0012', mensaje: 'no registrado', codigoHttp: 403 },
      { status: 403, statusText: 'Forbidden' },
    );
    expect(auth.haySesion()).toBe(false);
    expect(sessionStorage.getItem('vri.sesion')).toBeNull();
  });

  it('restaura la sesión vigente al recargar y descarta la vencida o dañada', () => {
    const usuario = { ...YO, fotoUrl: null };
    sessionStorage.setItem('vri.sesion', JSON.stringify({ token: 't', expiraEn: Date.now() + 60_000, usuario }));
    expect(crear().haySesion()).toBe(true);

    TestBed.resetTestingModule();
    sessionStorage.setItem('vri.sesion', JSON.stringify({ token: 't', expiraEn: Date.now() - 1, usuario }));
    expect(crear().haySesion()).toBe(false);
    expect(sessionStorage.getItem('vri.sesion')).toBeNull();

    TestBed.resetTestingModule();
    sessionStorage.setItem('vri.sesion', '{dañado');
    expect(crear().haySesion()).toBe(false);
  });

  it('la sesión vence con el token aunque la página siga abierta', () => {
    const auth = crear();
    const vence = Date.UTC(2026, 10, 29, 12, 0);
    auth.iniciarConGoogle('id', { exp: vence / 1000 } as ReclamosGoogle).subscribe();
    http.expectOne(`${environment.apiUrl}/auth/yo`).flush(YO);
    expect(auth.haySesion(vence - 60_000)).toBe(true);
    expect(auth.haySesion(vence)).toBe(false);
    expect(TestBed.inject(UsuarioActualService).usuario()).toBeNull();
  });

  it('al cerrar sesión borra todo y lleva a /login', () => {
    const auth = crear();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    auth.iniciarConGoogle('id', RECLAMOS).subscribe();
    http.expectOne(`${environment.apiUrl}/auth/yo`).flush(YO);

    auth.cerrarSesion();
    expect(auth.haySesion()).toBe(false);
    expect(sessionStorage.getItem('vri.sesion')).toBeNull();
    expect(navegar).toHaveBeenCalledWith(['/login']);
  });

  describe('vencimiento', () => {
    const INICIO = Date.UTC(2026, 11, 10, 14, 0);
    const UNA_HORA = 60 * 60_000;

    beforeEach(() => vi.useFakeTimers({ now: INICIO, toFake: ['setTimeout', 'clearTimeout', 'Date'] }));
    afterEach(() => vi.useRealTimers());

    function iniciar(auth: AuthService, vence = INICIO + UNA_HORA): void {
      auth.iniciarConGoogle('id', { exp: vence / 1000 } as ReclamosGoogle).subscribe();
      http.expectOne(`${environment.apiUrl}/auth/yo`).flush(YO);
    }

    it('avisa 5 minutos antes y al vencer cierra la sesión y lleva a /login recordando la pantalla', () => {
      const auth = crear();
      const router = TestBed.inject(Router);
      const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
      vi.spyOn(router, 'url', 'get').mockReturnValue('/contratos/7');
      const notificaciones = TestBed.inject(NotificacionService);
      iniciar(auth);

      vi.advanceTimersByTime(54 * 60_000);
      expect(notificaciones.actual()).toBeNull();

      vi.advanceTimersByTime(60_000);
      expect(notificaciones.actual()).toMatchObject({
        tipo: 'advertencia',
        titulo: 'Su sesión vence en 5 minutos',
        texto: 'Guarde sus cambios: después tendrá que iniciar sesión de nuevo.',
      });
      expect(navegar).not.toHaveBeenCalled();

      vi.advanceTimersByTime(5 * 60_000);
      expect(notificaciones.actual()).toMatchObject({ tipo: 'seguridad', titulo: 'Su sesión terminó' });
      expect(auth.sesion()).toBeNull();
      expect(sessionStorage.getItem('vri.sesion')).toBeNull();
      expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: { volver: '/contratos/7' } });
    });

    it('al recargar con menos de 5 minutos avisa de una vez con los minutos que quedan', () => {
      const usuario = { ...YO, fotoUrl: null };
      sessionStorage.setItem('vri.sesion', JSON.stringify({ token: 't', expiraEn: INICIO + 3 * 60_000, usuario }));
      crear();
      vi.advanceTimersByTime(0);
      expect(TestBed.inject(NotificacionService).actual()).toMatchObject({ titulo: 'Su sesión vence en 3 minutos' });
    });

    it('si el temporizador llega tarde (computador suspendido), la siguiente petición termina la sesión', () => {
      const auth = crear();
      const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      iniciar(auth);

      // El reloj avanza sin que corran los temporizadores.
      vi.setSystemTime(INICIO + UNA_HORA + 60_000);
      expect(auth.token()).toBeNull();
      expect(TestBed.inject(NotificacionService).actual()).toMatchObject({ titulo: 'Su sesión terminó' });
      // En la pantalla de inicio ('/') no hace falta recordar la ruta.
      expect(navegar).toHaveBeenCalledWith(['/login'], { queryParams: undefined });

      // Ya sin sesión, otra petición no repite el aviso ni la navegación.
      navegar.mockClear();
      auth.terminarSesion();
      expect(navegar).not.toHaveBeenCalled();
    });

    it('al cerrar sesión no quedan avisos pendientes', () => {
      const auth = crear();
      vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const notificaciones = TestBed.inject(NotificacionService);
      iniciar(auth);
      auth.cerrarSesion();
      notificaciones.cerrar();

      vi.advanceTimersByTime(UNA_HORA);
      expect(notificaciones.actual()).toBeNull();
    });
  });
});
