import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';

import { Pago, PagoPeticion } from '../modelos/pago';

/** Llamadas a `/api/contratos/{id}/pagos`. Consultar: todos; registrar, corregir y borrar: solo ADMIN. */
@Injectable({ providedIn: 'root' })
export class PagoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/contratos`;

  /** Del primero al último. */
  listar(contratoId: number): Observable<Pago[]> {
    return this.http.get<Pago[]>(`${this.url}/${contratoId}/pagos`);
  }

  /** Exige fecha de inicio; la fecha del pago no puede ser anterior y el saldo no puede quedar negativo. */
  crear(contratoId: number, peticion: PagoPeticion): Observable<Pago> {
    return this.http.post<Pago>(`${this.url}/${contratoId}/pagos`, peticion);
  }

  /** Solo el último pago. */
  actualizar(contratoId: number, id: number, peticion: PagoPeticion): Observable<Pago> {
    return this.http.put<Pago>(`${this.url}/${contratoId}/pagos/${id}`, peticion);
  }

  /** Solo el último pago, y no si el contrato tiene acta final (registrada o ya liquidado). */
  eliminar(contratoId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${contratoId}/pagos/${id}`);
  }
}
