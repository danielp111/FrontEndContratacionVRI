import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';

import { OrdenadorGasto, OrdenadorGastoPeticion } from '../modelos/ordenador-gasto';

/** Llamadas a `/api/ordenadores-gasto`. Crear, editar y cambiar el estado es solo para ADMIN. */
@Injectable({ providedIn: 'root' })
export class OrdenadorGastoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/ordenadores-gasto`;

  /**
   * Todos los periodos (son pocos), por nombre y el más reciente primero. Con `vigenteEn`, solo los
   * activos que cubren esa fecha: es la consulta de los selectores del contrato.
   */
  listar(vigenteEn?: string): Observable<OrdenadorGasto[]> {
    const params = vigenteEn ? new HttpParams().set('vigenteEn', vigenteEn) : undefined;
    return this.http.get<OrdenadorGasto[]>(this.url, { params });
  }

  consultar(id: number): Observable<OrdenadorGasto> {
    return this.http.get<OrdenadorGasto>(`${this.url}/${id}`);
  }

  /** 409 si se cruza con otro periodo activo de la misma persona y cargo. */
  crear(peticion: OrdenadorGastoPeticion): Observable<OrdenadorGasto> {
    return this.http.post<OrdenadorGasto>(this.url, peticion);
  }

  /** Con contratos, la persona, el cargo y la fecha desde no cambian (400). */
  actualizar(id: number, peticion: OrdenadorGastoPeticion): Observable<OrdenadorGasto> {
    return this.http.put<OrdenadorGasto>(`${this.url}/${id}`, peticion);
  }

  /** Activar falla con 409 si el periodo se cruza con otro activo. */
  cambiarEstado(id: number, activo: boolean): Observable<OrdenadorGasto> {
    return this.http.patch<OrdenadorGasto>(`${this.url}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }
}
