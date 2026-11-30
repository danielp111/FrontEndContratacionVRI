import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { environment } from '@env/environment';

import { FiltroRubros, Rubro, RubroPeticion } from '../modelos/rubro';

/** Llamadas a `/api/rubros`. */
@Injectable({ providedIn: 'root' })
export class RubroService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/rubros`;

  /** Búsqueda paginada en el servidor, ordenada por código (primero los más cortos). */
  buscar(filtro: FiltroRubros): Observable<PaginaRespuesta<Rubro>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanio', filtro.tamanio);
    const texto = filtro.texto?.trim();
    if (texto) {
      params = params.set('texto', texto);
    }
    if (filtro.activo !== undefined) {
      params = params.set('activo', filtro.activo);
    }
    return this.http.get<PaginaRespuesta<Rubro>>(this.url, { params });
  }

  consultar(id: number): Observable<Rubro> {
    return this.http.get<Rubro>(`${this.url}/${id}`);
  }

  crear(peticion: RubroPeticion): Observable<Rubro> {
    return this.http.post<Rubro>(this.url, peticion);
  }

  actualizar(id: number, peticion: RubroPeticion): Observable<Rubro> {
    return this.http.put<Rubro>(`${this.url}/${id}`, peticion);
  }

  /** Activa o inactiva. Un rubro inactivo no se ofrece en contratos nuevos. */
  cambiarEstado(id: number, activo: boolean): Observable<Rubro> {
    return this.http.patch<Rubro>(`${this.url}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }
}
