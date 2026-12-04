import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';

import { environment } from '@env/environment';

import {
  CampoContrato,
  ConteoObservaciones,
  Observacion,
  ObservacionPeticion,
  PendientesPorTipo,
} from '../modelos/observacion';

/** Llamadas a `/api/contratos/{id}/observaciones` y a la lista de campos observables. */
@Injectable({ providedIn: 'root' })
export class ObservacionService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/contratos`;

  /** La lista de campos no cambia mientras corre la aplicación: se pide una vez. */
  private campos$?: Observable<CampoContrato[]>;

  campos(): Observable<CampoContrato[]> {
    this.campos$ ??= this.http.get<CampoContrato[]>(`${this.url}/campos`).pipe(shareReplay(1));
    return this.campos$;
  }

  /** La más reciente primero. */
  listar(contratoId: number, campo?: string | null): Observable<Observacion[]> {
    const params = campo ? new HttpParams().set('campo', campo) : undefined;
    return this.http.get<Observacion[]>(`${this.url}/${contratoId}/observaciones`, { params });
  }

  /** Pendientes de todos los contratos por tipo (al abogado, solo los suyos). Para el inicio. */
  pendientesPorTipo(): Observable<PendientesPorTipo[]> {
    return this.http.get<PendientesPorTipo[]>(`${this.url}/observaciones-pendientes/por-tipo`);
  }

  conteo(contratoId: number): Observable<ConteoObservaciones> {
    return this.http.get<ConteoObservaciones>(`${this.url}/${contratoId}/observaciones/conteo`);
  }

  /** Un contrato anulado no admite observaciones nuevas. */
  agregar(contratoId: number, peticion: ObservacionPeticion): Observable<Observacion> {
    return this.http.post<Observacion>(`${this.url}/${contratoId}/observaciones`, peticion);
  }

  /** Una sola vez: resolverla de nuevo da 400. */
  resolver(contratoId: number, observacionId: number, respuesta: string | null): Observable<Observacion> {
    return this.http.patch<Observacion>(`${this.url}/${contratoId}/observaciones/${observacionId}/resolver`, {
      respuesta,
    });
  }
}
