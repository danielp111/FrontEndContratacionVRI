import { Injectable, computed, signal } from '@angular/core';

import { ETIQUETAS_ROL, Rol } from '@core/modelos/rol';
import { UsuarioActual } from '@core/modelos/usuario-actual';

/**
 * Usuario con sesión iniciada, para mostrarlo (header) y, más adelante, filtrar el menú por rol.
 * Lo llena `AuthService` al iniciar o restaurar la sesión; sin sesión es `null`.
 */
@Injectable({ providedIn: 'root' })
export class UsuarioActualService {
  private readonly usuarioActual = signal<UsuarioActual | null>(null);

  /** Usuario actual, o `null` si no hay sesión. */
  readonly usuario = this.usuarioActual.asReadonly();

  /** Texto del rol para mostrar ("Administrador"). */
  readonly etiquetaRol = computed(() => {
    const usuario = this.usuarioActual();
    return usuario ? ETIQUETAS_ROL[usuario.rol] : '';
  });

  /**
   * ADMIN administra los maestros (crear, editar, activar). Solo es para la experiencia de usuario:
   * el backend responde 403 a los demás roles.
   */
  readonly esAdmin = computed(() => this.usuarioActual()?.rol === 'ADMIN');

  /**
   * Crear proyectos y terceros: ADMIN y ABOGADO (el abogado registra al contratista o el proyecto que
   * le falta para el contrato). Editar e inactivar siguen siendo solo de ADMIN.
   */
  readonly puedeCrearProyectosYTerceros = computed(() => {
    const rol = this.usuarioActual()?.rol;
    return rol === 'ADMIN' || rol === 'ABOGADO';
  });

  /** El rol del usuario está entre los dados (sin sesión, nunca). */
  tieneRol(...roles: readonly Rol[]): boolean {
    const rol = this.usuarioActual()?.rol;
    return rol !== undefined && roles.includes(rol);
  }

  /** Iniciales del nombre, para el avatar cuando no hay foto ("UP"). */
  readonly iniciales = computed(() => {
    const palabras = this.usuarioActual()?.nombre.trim().split(/\s+/) ?? [];
    const primera = palabras[0]?.charAt(0) ?? '';
    const ultima = palabras.length > 1 ? palabras[palabras.length - 1].charAt(0) : '';
    return (primera + ultima).toUpperCase();
  });

  establecer(usuario: UsuarioActual): void {
    this.usuarioActual.set(usuario);
  }

  /** Lo llama `AuthService` al cerrar la sesión. Para cerrar sesión use `AuthService.cerrarSesion()`. */
  limpiar(): void {
    this.usuarioActual.set(null);
  }
}
