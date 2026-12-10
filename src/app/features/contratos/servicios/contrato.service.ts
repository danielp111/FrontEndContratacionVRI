import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { environment } from '@env/environment';

import {
  CierrePeticion,
  CodigoUnspsc,
  Contrato,
  ContratoCrearPeticion,
  ContratoFila,
  ContratoPeticion,
  DocumentoPresupuestal,
  DocumentoPresupuestalPeticion,
  FiltroContratos,
  Modificacion,
  ModificacionPeticion,
  Poliza,
  PolizaPeticion,
  ResumenContrato,
  Seguimiento,
  SeguimientoPeticion,
  TipoDocumentoPresupuestal,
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
    for (const clave of ['anio', 'estado', 'tipoContratoId', 'claseContratoId', 'responsableId', 'conObservaciones'] as const) {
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

  /** Campos calculados con lo guardado (tras registrar una adición o un pago). */
  consultarResumen(id: number): Observable<ResumenContrato> {
    return this.http.get<ResumenContrato>(`${this.url}/${id}/resumen`);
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

  // Adiciones (otrosíes) ---------------------------------------------------------

  /** Por fecha y en el orden en que se registraron. */
  listarModificaciones(contratoId: number): Observable<Modificacion[]> {
    return this.http.get<Modificacion[]>(`${this.url}/${contratoId}/modificaciones`);
  }

  /** Solo en contratos suscritos; la fecha no puede ser anterior a la suscripción. */
  crearModificacion(contratoId: number, peticion: ModificacionPeticion): Observable<Modificacion> {
    return this.http.post<Modificacion>(`${this.url}/${contratoId}/modificaciones`, peticion);
  }

  /** El backend la rechaza si el saldo del contrato quedaría negativo. */
  actualizarModificacion(contratoId: number, id: number, peticion: ModificacionPeticion): Observable<Modificacion> {
    return this.http.put<Modificacion>(`${this.url}/${contratoId}/modificaciones/${id}`, peticion);
  }

  /** El backend la rechaza si el saldo del contrato quedaría negativo. */
  eliminarModificacion(contratoId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${contratoId}/modificaciones/${id}`);
  }

  // CDP y RP ---------------------------------------------------------------------

  /** En el orden en que se registraron. */
  listarDocumentos(contratoId: number, tipo: TipoDocumentoPresupuestal): Observable<DocumentoPresupuestal[]> {
    return this.http.get<DocumentoPresupuestal[]>(`${this.url}/${contratoId}/${tipo}`);
  }

  /** En cualquier estado salvo anulado. Un número repetido en el contrato da 409. */
  crearDocumento(
    contratoId: number,
    tipo: TipoDocumentoPresupuestal,
    peticion: DocumentoPresupuestalPeticion,
  ): Observable<DocumentoPresupuestal> {
    return this.http.post<DocumentoPresupuestal>(`${this.url}/${contratoId}/${tipo}`, peticion);
  }

  actualizarDocumento(
    contratoId: number,
    tipo: TipoDocumentoPresupuestal,
    id: number,
    peticion: DocumentoPresupuestalPeticion,
  ): Observable<DocumentoPresupuestal> {
    return this.http.put<DocumentoPresupuestal>(`${this.url}/${contratoId}/${tipo}/${id}`, peticion);
  }

  eliminarDocumento(contratoId: number, tipo: TipoDocumentoPresupuestal, id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${contratoId}/${tipo}/${id}`);
  }

  // Códigos UNSPSC ---------------------------------------------------------------

  /** Ordenados por código. */
  listarUnspsc(contratoId: number): Observable<CodigoUnspsc[]> {
    return this.http.get<CodigoUnspsc[]>(`${this.url}/${contratoId}/unspsc`);
  }

  /** 8 dígitos (el backend quita los espacios). Un código repetido en el contrato da 409. No se corrigen: se quitan. */
  agregarUnspsc(contratoId: number, codigo: string): Observable<CodigoUnspsc> {
    return this.http.post<CodigoUnspsc>(`${this.url}/${contratoId}/unspsc`, { codigo });
  }

  eliminarUnspsc(contratoId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${contratoId}/unspsc/${id}`);
  }

  // Pólizas ----------------------------------------------------------------------

  /** En el orden en que se registraron. */
  listarPolizas(contratoId: number): Observable<Poliza[]> {
    return this.http.get<Poliza[]>(`${this.url}/${contratoId}/polizas`);
  }

  /** En cualquier estado salvo anulado. Un número repetido en el contrato da 409. */
  crearPoliza(contratoId: number, peticion: PolizaPeticion): Observable<Poliza> {
    return this.http.post<Poliza>(`${this.url}/${contratoId}/polizas`, peticion);
  }

  /** La aseguradora solo debe estar activa si cambia. */
  actualizarPoliza(contratoId: number, id: number, peticion: PolizaPeticion): Observable<Poliza> {
    return this.http.put<Poliza>(`${this.url}/${contratoId}/polizas/${id}`, peticion);
  }

  eliminarPoliza(contratoId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${contratoId}/polizas/${id}`);
  }
}
