import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Rol } from '@core/modelos/rol';
import { environment } from '@env/environment';

import { Usuario, UsuarioPeticion } from '../modelos/usuario';

/** Llamadas a `/api/usuarios`. Todo es solo para ADMIN, también las consultas. */
@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  /** Todas las cuentas (son pocas), ordenadas por nombre. */
  listar(filtro: { rol?: Rol; activo?: boolean } = {}): Observable<Usuario[]> {
    let params = new HttpParams();
    if (filtro.rol) {
      params = params.set('rol', filtro.rol);
    }
    if (filtro.activo !== undefined) {
      params = params.set('activo', filtro.activo);
    }
    return this.http.get<Usuario[]>(this.url, { params });
  }

  consultar(id: number): Observable<Usuario> {
    return this.http.get<Usuario>(`${this.url}/${id}`);
  }

  /** 409 si el correo ya está registrado. */
  crear(peticion: UsuarioPeticion): Observable<Usuario> {
    return this.http.post<Usuario>(this.url, peticion);
  }

  /**
   * 400 si quita el rol ABOGADO a quien tiene datos de abogado, si el administrador se quita su propio
   * rol ADMIN o si cambia el correo de quien ya ingresó con Google.
   */
  actualizar(id: number, peticion: UsuarioPeticion): Observable<Usuario> {
    return this.http.put<Usuario>(`${this.url}/${id}`, peticion);
  }

  /** Un usuario inactivo no puede iniciar sesión. El administrador no puede inactivarse a sí mismo (400). */
  cambiarEstado(id: number, activo: boolean): Observable<Usuario> {
    return this.http.patch<Usuario>(`${this.url}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }
}
