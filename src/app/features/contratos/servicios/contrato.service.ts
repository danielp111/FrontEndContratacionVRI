import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { environment } from '@env/environment';

import {
  CierrePeticion,
  Contrato,
  ContratoCrearPeticion,
  ContratoFila,
  ContratoPeticion,
  FiltroContratos,
  Seguimiento,
  SeguimientoPeticion,
} from '../modelos/contrato';

/**
 * Llamadas a `/api/contratos`. ADMIN y ABOGADO escriben (el abogado solo los suyos: el backend
 * responde 403 con los de otro); el cierre es solo de ADMIN; VICERRECTOR solo consulta.
 */
@Injectable({ providedIn: 'root' })
export class ContratoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/contratos`;

  /** Búsqueda paginada: año y consecutivo descendentes. A un abogado le llegan solo los suyos. */
  buscar(filtro: FiltroContratos): Observable<PaginaRespuesta<ContratoFila>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanio', filtro.tamanio);
    for (const clave of ['numero', 'contratista', 'texto'] as const) {
      const valor = filtro[clave]?.trim();
      if (valor) {
        params = params.set(clave, valor);
      }
    }
    for (const clave of ['anio', 'estado', 'tipoContratoId', 'claseContratoId', 'responsableId'] as const) {
      const valor = filtro[clave];
      if (valor !== undefined && valor !== null) {
        params = params.set(clave, valor);
      }
    }
    return this.http.get<PaginaRespuesta<ContratoFila>>(this.url, { params });
  }

  consultar(id: number): Observable<Contrato> {
    return this.http.get<Contrato>(`${this.url}/${id}`);
  }

  /** Crea el contrato en trámite y le asigna el número (el consecutivo solo se consume si se guarda). */
  crear(peticion: ContratoCrearPeticion): Observable<Contrato> {
    return this.http.post<Contrato>(this.url, peticion);
  }

  /** Formulario completo: lo que no se envía queda vacío. */
  actualizar(id: number, peticion: ContratoPeticion): Observable<Contrato> {
    return this.http.put<Contrato>(`${this.url}/${id}`, peticion);
  }

  /** Terminación, acta final y certificación de pago (solo ADMIN). */
  registrarCierre(id: number, peticion: CierrePeticion): Observable<Contrato> {
    return this.http.patch<Contrato>(`${this.url}/${id}/cierre`, peticion);
  }

  /** Solo en trámite. Irreversible: el número no se reutiliza. */
  anular(id: number, motivo: string): Observable<Contrato> {
    return this.http.patch<Contrato>(`${this.url}/${id}/anular`, { motivo });
  }

  // Supervisores e interventores ------------------------------------------------

  listarSeguimientos(contratoId: number): Observable<Seguimiento[]> {
    return this.http.get<Seguimiento[]>(`${this.url}/${contratoId}/seguimientos`);
  }

  /** El tipo de seguimiento del contrato debe estar guardado y admitir el rol. */
  crearSeguimiento(contratoId: number, peticion: SeguimientoPeticion): Observable<Seguimiento> {
    return this.http.post<Seguimiento>(`${this.url}/${contratoId}/seguimientos`, peticion);
  }

  actualizarSeguimiento(contratoId: number, id: number, peticion: SeguimientoPeticion): Observable<Seguimiento> {
    return this.http.put<Seguimiento>(`${this.url}/${contratoId}/seguimientos/${id}`, peticion);
  }
}
