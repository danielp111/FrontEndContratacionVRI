import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';

import { Sesion, UsuarioAutenticado } from '@core/modelos/sesion';
import { environment } from '@env/environment';

import { ReclamosGoogle } from './google-oidc.service';
import { UsuarioActualService } from './usuario-actual.service';

const CLAVE_SESION = 'vri.sesion';

/**
 * Sesión del usuario.
 *
 * Google solo confirma la identidad. El backend es servidor de recursos: valida el ID token de Google
 * en cada petición (firma, audiencia, dominio) y lo convierte en el usuario del sistema, que debe
 * existir y estar activo (lo crea un ADMIN). Al iniciar sesión se llama `GET /api/auth/yo` con el
 * token para saber quién es y con qué rol; desde ahí el interceptor envía el mismo token.
 *
 * La sesión se guarda en sessionStorage: dura mientras la pestaña esté abierta y, como el ID token de
 * Google vence a la hora, a la hora hay que volver a iniciar sesión.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly usuarioActual = inject(UsuarioActualService);

  private readonly sesionActual = signal<Sesion | null>(null);
  readonly sesion = this.sesionActual.asReadonly();
  readonly autenticado = computed(() => this.sesionActual() !== null);

  constructor() {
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

  /** Hay sesión y no ha vencido. Si venció, la borra. */
  haySesion(ahora = Date.now()): boolean {
    const sesion = this.sesionActual();
    if (sesion && sesion.expiraEn <= ahora) {
      this.limpiar();
      return false;
    }
    return sesion !== null;
  }

  /** Token para `Authorization: Bearer …`, o null si no hay sesión vigente. */
  token(): string | null {
    return this.haySesion() ? this.sesionActual()!.token : null;
  }

  /** Borra la sesión y lleva a /login. */
  cerrarSesion(): void {
    this.limpiar();
    void this.router.navigate(['/login']);
  }

  private guardar(sesion: Sesion): void {
    sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
    this.sesionActual.set(sesion);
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
    sessionStorage.removeItem(CLAVE_SESION);
    this.sesionActual.set(null);
    this.usuarioActual.limpiar();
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
