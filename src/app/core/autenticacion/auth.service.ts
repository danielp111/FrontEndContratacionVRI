import { HttpClient, HttpHeaders } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';

import { Sesion, UsuarioAutenticado } from '@core/modelos/sesion';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { ReclamosGoogle } from './google-oidc.service';
import { UsuarioActualService } from './usuario-actual.service';

const CLAVE_SESION = 'vri.sesion';

/** Cuánto antes del vencimiento se avisa al usuario para que guarde sus cambios. */
export const AVISO_ANTES_DE_VENCER_MS = 5 * 60_000;

/** Mayor espera que admite setTimeout (unos 24 días); más larga, se dispararía de inmediato. */
const MAXIMA_ESPERA_MS = 2_147_483_647;

/**
 * Sesión del usuario.
 *
 * Google solo confirma la identidad. El backend es servidor de recursos: valida el ID token de Google
 * en cada petición (firma, audiencia, dominio) y lo convierte en el usuario del sistema, que debe
 * existir y estar activo (lo crea un ADMIN). Al iniciar sesión se llama `GET /api/auth/yo` con el
 * token para saber quién es y con qué rol; desde ahí el interceptor envía el mismo token.
 *
 * La sesión se guarda en sessionStorage: dura mientras la pestaña esté abierta y, como el ID token de
 * Google vence a la hora, a la hora hay que volver a iniciar sesión. Cinco minutos antes se avisa para
 * que el usuario guarde sus cambios; al vencer se cierra la sesión, se avisa y se lleva a
 * `/login?volver=<pantalla actual>`, para regresar a la misma pantalla después de iniciar sesión.
 * Si los temporizadores llegan tarde (el computador estuvo suspendido), lo mismo pasa con la siguiente
 * petición a la API o el siguiente cambio de pantalla.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly usuarioActual = inject(UsuarioActualService);
  private readonly notificaciones = inject(NotificacionService);

  private temporizadorAviso: ReturnType<typeof setTimeout> | null = null;
  private temporizadorVencimiento: ReturnType<typeof setTimeout> | null = null;

  private readonly sesionActual = signal<Sesion | null>(null);
  readonly sesion = this.sesionActual.asReadonly();
  readonly autenticado = computed(() => this.sesionActual() !== null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.detenerTemporizadores());
    this.restaurar();
  }

  /**
   * Pregunta al backend quién es el dueño del ID token de Google (`GET /api/auth/yo`) y, si tiene
   * acceso, guarda la sesión. 401: token inválido; 403: usuario no registrado o inactivo.
   */
  iniciarConGoogle(idToken: string, reclamos: ReclamosGoogle): Observable<Sesion> {
    const headers = new HttpHeaders({ Authorization: `Bearer ${idToken}` });
    return this.http.get<UsuarioAutenticado>(`${environment.apiUrl}/auth/yo`, { headers }).pipe(
      map((usuario) => ({
        token: idToken,
        expiraEn: reclamos.exp * 1000,
        usuario: { ...usuario, fotoUrl: reclamos.picture ?? null },
      })),
      tap((sesion) => this.guardar(sesion)),
    );
  }

  /**
   * Hay sesión y no ha vencido. Si venció, avisa y la borra (la guardia lleva luego a /login con la
   * ruta de regreso).
   */
  haySesion(ahora = Date.now()): boolean {
    const sesion = this.sesionActual();
    if (sesion && sesion.expiraEn <= ahora) {
      this.avisarFin();
      this.limpiar();
      return false;
    }
    return sesion !== null;
  }

  /**
   * Token para `Authorization: Bearer …`, o null si no hay sesión vigente. Si ya venció, termina la
   * sesión (avisa y lleva a /login) y la petición sale sin token.
   */
  token(ahora = Date.now()): string | null {
    const sesion = this.sesionActual();
    if (sesion && sesion.expiraEn <= ahora) {
      this.terminarSesion();
      return null;
    }
    return sesion?.token ?? null;
  }

  /** El usuario cierra la sesión: borra todo y lleva a /login. */
  cerrarSesion(): void {
    this.limpiar();
    void this.router.navigate(['/login']);
  }

  /**
   * La sesión terminó sin que el usuario la cerrara (venció o el backend ya no acepta el token): avisa,
   * la borra y lleva a /login recordando la pantalla actual. Sin sesión no hace nada: varios 401
   * seguidos no repiten el aviso.
   */
  terminarSesion(): void {
    if (!this.sesionActual()) {
      return;
    }
    const actual = this.router.url;
    this.avisarFin();
    this.limpiar();
    const volver = actual && actual !== '/' && !actual.startsWith('/login') ? { volver: actual } : undefined;
    void this.router.navigate(['/login'], { queryParams: volver });
  }

  private guardar(sesion: Sesion): void {
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
    this.sesionActual.set(sesion);
    this.programarVencimiento(sesion.expiraEn);
    this.usuarioActual.establecer({
      id: sesion.usuario.id,
      nombre: sesion.usuario.nombre,
      correo: sesion.usuario.correo,
      rol: sesion.usuario.rol,
      fotoUrl: sesion.usuario.fotoUrl,
      abogadoId: sesion.usuario.abogadoId,
    });
  }

  private limpiar(): void {
    this.detenerTemporizadores();
    sessionStorage.removeItem(CLAVE_SESION);
    this.sesionActual.set(null);
    this.usuarioActual.limpiar();
  }

  /** Programa el aviso (5 minutos antes) y el fin de la sesión según el vencimiento del token. */
  private programarVencimiento(expiraEn: number, ahora = Date.now()): void {
    this.detenerTemporizadores();
    const restante = expiraEn - ahora;
    if (restante <= 0 || restante > MAXIMA_ESPERA_MS) {
      return;
    }
    // Con menos de 5 minutos (se recargó la página casi al final) avisa de una vez.
    const hastaAviso = Math.max(0, restante - AVISO_ANTES_DE_VENCER_MS);
    this.temporizadorAviso = setTimeout(() => this.avisarVencimiento(expiraEn), hastaAviso);
    this.temporizadorVencimiento = setTimeout(() => this.terminarSesion(), restante);
  }

  private avisarVencimiento(expiraEn: number): void {
    const minutos = Math.ceil((expiraEn - Date.now()) / 60_000);
    if (minutos <= 0) {
      return;
    }
    this.notificaciones.advertencia(
      minutos === 1 ? 'Su sesión vence en 1 minuto' : `Su sesión vence en ${minutos} minutos`,
      'Guarde sus cambios: después tendrá que iniciar sesión de nuevo.',
    );
  }

  private avisarFin(): void {
    this.notificaciones.seguridad(
      'Su sesión terminó',
      'Inicie sesión de nuevo con su cuenta institucional para volver a esta pantalla.',
    );
  }

  private detenerTemporizadores(): void {
    if (this.temporizadorAviso !== null) {
      clearTimeout(this.temporizadorAviso);
      this.temporizadorAviso = null;
    }
    if (this.temporizadorVencimiento !== null) {
      clearTimeout(this.temporizadorVencimiento);
      this.temporizadorVencimiento = null;
    }
  }

  /** Al recargar la página, recupera la sesión guardada si sigue vigente. */
  private restaurar(): void {
    const guardada = sessionStorage.getItem(CLAVE_SESION);
    if (!guardada) {
      return;
    }
    try {
      const sesion = JSON.parse(guardada) as Sesion;
      if (typeof sesion.token === 'string' && sesion.expiraEn > Date.now() && sesion.usuario) {
        this.guardar(sesion);
        return;
      }
    } catch {
      // Valor dañado: se descarta.
    }
    this.limpiar();
  }
}
