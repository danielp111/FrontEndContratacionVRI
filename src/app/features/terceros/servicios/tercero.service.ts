import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { environment } from '@env/environment';

import {
  FiltroTerceros,
  PersonaJuridica,
  PersonaJuridicaPeticion,
  PersonaNatural,
  PersonaNaturalPeticion,
  Tercero,
  TerceroResumen,
} from '../modelos/tercero';

/** Llamadas a `/api/terceros`. Crear, editar y cambiar el estado es solo para ADMIN. */
@Injectable({ providedIn: 'root' })
export class TerceroService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/terceros`;

  /** Búsqueda paginada en el servidor, ordenada por nombre. */
  buscar(filtro: FiltroTerceros): Observable<PaginaRespuesta<TerceroResumen>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanio', filtro.tamanio);
    const documento = filtro.documento?.trim();
    if (documento) {
      params = params.set('documento', documento);
    }
    const nombre = filtro.nombre?.trim();
    if (nombre) {
      params = params.set('nombre', nombre);
    }
    if (filtro.naturaleza) {
      params = params.set('naturaleza', filtro.naturaleza);
    }
    if (filtro.activo !== undefined) {
      params = params.set('activo', filtro.activo);
    }
    return this.http.get<PaginaRespuesta<TerceroResumen>>(this.url, { params });
  }

  /** Devuelve la forma natural o jurídica según `naturaleza`. */
  consultar(id: number): Observable<Tercero> {
    return this.http.get<Tercero>(`${this.url}/${id}`);
  }

  crearNatural(peticion: PersonaNaturalPeticion): Observable<PersonaNatural> {
    return this.http.post<PersonaNatural>(`${this.url}/naturales`, peticion);
  }

  crearJuridica(peticion: PersonaJuridicaPeticion): Observable<PersonaJuridica> {
    return this.http.post<PersonaJuridica>(`${this.url}/juridicas`, peticion);
  }

  actualizarNatural(id: number, peticion: PersonaNaturalPeticion): Observable<PersonaNatural> {
    return this.http.put<PersonaNatural>(`${this.url}/naturales/${id}`, peticion);
  }

  actualizarJuridica(id: number, peticion: PersonaJuridicaPeticion): Observable<PersonaJuridica> {
    return this.http.put<PersonaJuridica>(`${this.url}/juridicas/${id}`, peticion);
  }

  /** Activa o inactiva. Un tercero inactivo no se puede asignar en contratos nuevos. */
  cambiarEstado(id: number, activo: boolean): Observable<Tercero> {
    return this.http.patch<Tercero>(`${this.url}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }
}
