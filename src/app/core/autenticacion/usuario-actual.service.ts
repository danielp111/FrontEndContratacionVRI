import { Injectable, computed, signal } from '@angular/core';

import { ETIQUETAS_ROL } from '@core/modelos/rol';
import { UsuarioActual } from '@core/modelos/usuario-actual';

/**
 * Usuario con sesión iniciada.
 *
 * Por ahora arranca con un usuario simulado. Cuando exista el inicio de sesión
 * con Google, este servicio recibirá el usuario que devuelva el backend.
 */
@Injectable({ providedIn: 'root' })
export class UsuarioActualService {
  private readonly usuarioActual = signal<UsuarioActual | null>({
    nombre: 'Usuario de Prueba',
    correo: 'usuario.prueba@unicauca.edu.co',
    rol: 'ADMIN',
    fotoUrl: null,
  });

  /** Usuario actual, o `null` si no hay sesión. */
  readonly usuario = this.usuarioActual.asReadonly();

  /** Texto del rol para mostrar ("Administrador"). */
  readonly etiquetaRol = computed(() => {
    const usuario = this.usuarioActual();
    return usuario ? ETIQUETAS_ROL[usuario.rol] : '';
  });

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

  /** Cierra la sesión. Cuando exista el login, además borrará el token y llevará a /login. */
  cerrarSesion(): void {
    this.usuarioActual.set(null);
  }
}
