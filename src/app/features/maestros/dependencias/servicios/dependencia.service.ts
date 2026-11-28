import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';
import { Dependencia, DependenciaPeticion } from '../modelos/dependencia';

/** Llamadas a `/api/dependencias`. */
@Injectable({ providedIn: 'root' })
export class DependenciaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/dependencias`;

  /** Todas las dependencias ordenadas por nombre; `activo` filtra por estado. El backend no pagina. */
  listar(activo?: boolean): Observable<Dependencia[]> {
    let params = new HttpParams();
    if (activo !== undefined) {
      params = params.set('activo', activo);
    }
    return this.http.get<Dependencia[]>(this.url, { params });
  }

  consultar(id: number): Observable<Dependencia> {
    return this.http.get<Dependencia>(`${this.url}/${id}`);
  }

  crear(peticion: DependenciaPeticion): Observable<Dependencia> {
    return this.http.post<Dependencia>(this.url, peticion);
  }

  actualizar(id: number, peticion: DependenciaPeticion): Observable<Dependencia> {
    return this.http.put<Dependencia>(`${this.url}/${id}`, peticion);
  }

  /** Activa o inactiva. No hay borrado: una dependencia que no se usa se inactiva. */
  cambiarEstado(id: number, activo: boolean): Observable<Dependencia> {
    return this.http.patch<Dependencia>(`${this.url}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }
}
