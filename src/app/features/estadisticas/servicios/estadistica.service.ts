import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';

import {
  ConteoPorEstado,
  ConteoPorFecha,
  ConteoPorFuente,
  ConteoPorProyecto,
  TipoTerminacion,
} from '../modelos/estadistica';

/**
 * Llamadas a `/api/estadisticas/contratos` (solo GET, para ADMIN, ABOGADO y VICERRECTOR). `anio`
 * nulo = todos los años. Los rangos de fechas incluyen ambos extremos; uno invertido da 400.
 */
@Injectable({ providedIn: 'root' })
export class EstadisticaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/estadisticas/contratos`;

  porFuenteFinanciacion(anio: number | null): Observable<ConteoPorFuente> {
    return this.http.get<ConteoPorFuente>(`${this.url}/por-fuente-financiacion`, {
      params: conAnio(anio),
    });
  }

  porProyecto(anio: number | null): Observable<ConteoPorProyecto> {
    return this.http.get<ConteoPorProyecto>(`${this.url}/por-proyecto`, { params: conAnio(anio) });
  }

  /** Contratos con fecha de suscripción en el rango, por estado. */
  porEstado(suscripcionDesde: string, suscripcionHasta: string): Observable<ConteoPorEstado> {
    return this.http.get<ConteoPorEstado>(`${this.url}/por-estado`, {
      params: new HttpParams()
        .set('suscripcionDesde', suscripcionDesde)
        .set('suscripcionHasta', suscripcionHasta),
    });
  }

  /** Contratos con la terminación (pactada o real) en el rango: la cantidad y la lista. */
  porTerminacion(tipo: TipoTerminacion, desde: string, hasta: string): Observable<ConteoPorFecha> {
    const ruta = tipo === 'pactada' ? 'por-terminacion-pactada' : 'por-terminacion';
    return this.http.get<ConteoPorFecha>(`${this.url}/${ruta}`, {
      params: new HttpParams().set('desde', desde).set('hasta', hasta),
    });
  }
}

function conAnio(anio: number | null): HttpParams {
  return anio === null ? new HttpParams() : new HttpParams().set('anio', anio);
}
