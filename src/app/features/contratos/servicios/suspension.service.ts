import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';

import { Suspension, SuspensionPeticion } from '../modelos/suspension';

/**
 * Llamadas a `/api/contratos/{id}/suspensiones`. Todos los roles leen; ADMIN y el abogado
 * responsable registran, corrigen y borran (el backend responde 403 a los demás).
 */
@Injectable({ providedIn: 'root' })
export class SuspensionService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/contratos`;

  /** La más reciente primero. */
  listar(contratoId: number): Observable<Suspension[]> {
    return this.http.get<Suspension[]>(this.ruta(contratoId));
  }

  crear(contratoId: number, peticion: SuspensionPeticion): Observable<Suspension> {
    return this.http.post<Suspension>(this.ruta(contratoId), peticion);
  }

  actualizar(contratoId: number, suspensionId: number, peticion: SuspensionPeticion): Observable<Suspension> {
    return this.http.put<Suspension>(`${this.ruta(contratoId)}/${suspensionId}`, peticion);
  }

  eliminar(contratoId: number, suspensionId: number): Observable<void> {
    return this.http.delete<void>(`${this.ruta(contratoId)}/${suspensionId}`);
  }

  private ruta(contratoId: number): string {
    return `${this.url}/${contratoId}/suspensiones`;
  }
}
