import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';

import {
  ClaseContrato,
  ClaseContratoActualizarPeticion,
  ClaseContratoCrearPeticion,
} from '../modelos/clase-contrato';

/**
 * Llamadas a `/api/clases-contrato`. Son pocas (unas 32) y llegan completas, ordenadas por ámbito
 * y código: la búsqueda y los filtros se hacen en el navegador.
 */
@Injectable({ providedIn: 'root' })
export class ClaseContratoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/clases-contrato`;

  listar(): Observable<ClaseContrato[]> {
    return this.http.get<ClaseContrato[]>(this.url);
  }

  consultar(id: number): Observable<ClaseContrato> {
    return this.http.get<ClaseContrato>(`${this.url}/${id}`);
  }

  crear(peticion: ClaseContratoCrearPeticion): Observable<ClaseContrato> {
    return this.http.post<ClaseContrato>(this.url, peticion);
  }

  /** Solo cambia el nombre: el código y el ámbito son fijos. */
  actualizar(id: number, peticion: ClaseContratoActualizarPeticion): Observable<ClaseContrato> {
    return this.http.put<ClaseContrato>(`${this.url}/${id}`, peticion);
  }

  /** Una clase inactiva no se ofrece en contratos nuevos; los que la tienen la conservan. */
  cambiarEstado(id: number, activo: boolean): Observable<ClaseContrato> {
    return this.http.patch<ClaseContrato>(`${this.url}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }
}
