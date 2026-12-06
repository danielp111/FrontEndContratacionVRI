import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '@env/environment';
import { guardarArchivo } from '@shared/utilidades/archivos';

import { PeriodoSireci, nombreExcel } from '../modelos/reporte-sireci';

/**
 * Llamadas a `/api/reportes-sireci`. Generar: solo ADMIN. Consultar y descargar: ADMIN y VICERRECTOR
 * (el abogado no: el reporte trae todos los contratos).
 */
@Injectable({ providedIn: 'root' })
export class ReporteSireciService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/reportes-sireci`;

  /** Periodos generados, el más reciente primero, sin las filas. */
  listarPeriodos(): Observable<PeriodoSireci[]> {
    return this.http.get<PeriodoSireci[]>(this.url);
  }

  /** El periodo con sus filas; 404 si no se ha generado o no tuvo contratos. */
  consultar(anio: number, mes: number): Observable<PeriodoSireci> {
    return this.http.get<PeriodoSireci>(`${this.url}/${anio}/${mes}`);
  }

  /**
   * Genera el periodo o vuelve a generar el último (reemplaza sus filas). 400 si es un mes futuro o
   * anterior al último generado. Responde los contratos y las advertencias; sin contratos no guarda nada.
   */
  generar(anio: number, mes: number): Observable<PeriodoSireci> {
    return this.http.post<PeriodoSireci>(`${this.url}/${anio}/${mes}`, null);
  }

  /** El formulario en Excel (.xlsx), armado con lo guardado al generar. */
  descargarExcel(anio: number, mes: number): Observable<Blob> {
    return this.http.get(`${this.url}/${anio}/${mes}/excel`, { responseType: 'blob' });
  }

  /** Descarga el Excel y lo entrega al navegador como "SIRECI-F5.2-AAAA-MM.xlsx". */
  guardarExcel(anio: number, mes: number): Observable<void> {
    return this.descargarExcel(anio, mes).pipe(map((excel) => guardarArchivo(excel, nombreExcel(anio, mes))));
  }
}
