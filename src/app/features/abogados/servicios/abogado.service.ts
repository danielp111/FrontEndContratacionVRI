import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';

import { Abogado, AbogadoPeticion, DatosContactoPeticion } from '../modelos/abogado';

/**
 * Llamadas a `/api/abogados`. Consultar: todos los roles. Crear, editar y cambiar el estado: solo
 * ADMIN. El propio abogado actualiza sus datos de contacto con `PUT /api/abogados/yo`.
 */
@Injectable({ providedIn: 'root' })
export class AbogadoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/abogados`;

  /** Todos los abogados (son pocos), por apellidos. */
  listar(activo?: boolean): Observable<Abogado[]> {
    const params = activo === undefined ? undefined : new HttpParams().set('activo', activo);
    return this.http.get<Abogado[]>(this.url, { params });
  }

  consultar(id: number): Observable<Abogado> {
    return this.http.get<Abogado>(`${this.url}/${id}`);
  }

  /** 409 si la cuenta ya tiene datos de abogado o el documento ya está registrado. */
  crear(peticion: AbogadoPeticion): Observable<Abogado> {
    return this.http.post<Abogado>(this.url, peticion);
  }

  actualizar(id: number, peticion: AbogadoPeticion): Observable<Abogado> {
    return this.http.put<Abogado>(`${this.url}/${id}`, peticion);
  }

  /** Un abogado inactivo no se puede asignar como responsable de contratos nuevos. */
  cambiarEstado(id: number, activo: boolean): Observable<Abogado> {
    return this.http.patch<Abogado>(`${this.url}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }

  /** El abogado de la sesión actualiza su teléfono, correo institucional y tarjeta profesional. */
  actualizarMisDatos(peticion: DatosContactoPeticion): Observable<Abogado> {
    return this.http.put<Abogado>(`${this.url}/yo`, peticion);
  }
}
