import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';

import {
  Consecutivo,
  SerieDocumental,
  SeriePeticion,
  TipoContrato,
  TipoContratoPeticion,
} from '../modelos/tipo-contrato';

/**
 * Llamadas a `/api/series-documentales` y `/api/tipos-contrato`. Son listas cortas (unas 15 series
 * y 17 tipos) que llegan completas: la búsqueda y los filtros se hacen en el navegador.
 */
@Injectable({ providedIn: 'root' })
export class TipoContratoService {
  private readonly http = inject(HttpClient);
  private readonly urlSeries = `${environment.apiUrl}/series-documentales`;
  private readonly urlTipos = `${environment.apiUrl}/tipos-contrato`;

  // Series documentales -------------------------------------------------------

  listarSeries(): Observable<SerieDocumental[]> {
    return this.http.get<SerieDocumental[]>(this.urlSeries);
  }

  consultarSerie(id: number): Observable<SerieDocumental> {
    return this.http.get<SerieDocumental>(`${this.urlSeries}/${id}`);
  }

  crearSerie(peticion: SeriePeticion): Observable<SerieDocumental> {
    return this.http.post<SerieDocumental>(this.urlSeries, peticion);
  }

  actualizarSerie(id: number, peticion: SeriePeticion): Observable<SerieDocumental> {
    return this.http.put<SerieDocumental>(`${this.urlSeries}/${id}`, peticion);
  }

  /** Una serie inactiva deja de ofrecer sus tipos y de generar números. */
  cambiarEstadoSerie(id: number, activo: boolean): Observable<SerieDocumental> {
    return this.http.patch<SerieDocumental>(`${this.urlSeries}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }

  /** Consecutivo de todas las series en un año (último número y siguiente), en una sola consulta. */
  listarConsecutivos(anio: number): Observable<Consecutivo[]> {
    return this.http.get<Consecutivo[]>(`${this.urlSeries}/consecutivos/${anio}`);
  }

  /** Consecutivo de una serie en un año. Informativo: no reserva el número. */
  consultarConsecutivo(serieId: number, anio: number): Observable<Consecutivo> {
    return this.http.get<Consecutivo>(`${this.urlSeries}/${serieId}/consecutivos/${anio}`);
  }

  // Tipos de contrato ---------------------------------------------------------

  /** Todos los tipos (activos e inactivos), ordenados por nombre. */
  listarTipos(): Observable<TipoContrato[]> {
    return this.http.get<TipoContrato[]>(this.urlTipos);
  }

  /** Tipos activos con serie activa: los que pueden generar números (selectores del contrato). */
  listarTiposActivos(): Observable<TipoContrato[]> {
    return this.http.get<TipoContrato[]>(`${this.urlTipos}/activos`);
  }

  consultarTipo(id: number): Observable<TipoContrato> {
    return this.http.get<TipoContrato>(`${this.urlTipos}/${id}`);
  }

  crearTipo(peticion: TipoContratoPeticion): Observable<TipoContrato> {
    return this.http.post<TipoContrato>(this.urlTipos, peticion);
  }

  actualizarTipo(id: number, peticion: TipoContratoPeticion): Observable<TipoContrato> {
    return this.http.put<TipoContrato>(`${this.urlTipos}/${id}`, peticion);
  }

  /** Un tipo inactivo no se ofrece para contratos nuevos ni genera números. */
  cambiarEstadoTipo(id: number, activo: boolean): Observable<TipoContrato> {
    return this.http.patch<TipoContrato>(`${this.urlTipos}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }
}
