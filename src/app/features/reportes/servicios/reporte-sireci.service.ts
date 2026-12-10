import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { environment } from '@env/environment';
import { guardarArchivo } from '@shared/utilidades/archivos';

import { FormularioSireci, PeriodoSireci, VistaPreviaSireci, nombreExcel } from '../modelos/reporte-sireci';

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

  /**
   * El periodo con las filas del formulario; 404 si no se ha generado o no tuvo contratos ni
   * convenios. Un formulario sin filas en un periodo generado responde con `filas` vacías.
   */
  consultar(anio: number, mes: number, formulario: FormularioSireci = 'F5_2'): Observable<PeriodoSireci> {
    return this.http.get<PeriodoSireci>(`${this.url}/${anio}/${mes}`, { params: { formulario } });
  }

  /**
   * Qué contratos entrarían en el mes con los datos de hoy y cuáles no, con el motivo. Solo lee: sirve
   * para un mes generado o no. 400 si es un mes futuro.
   */
  vistaPrevia(anio: number, mes: number): Observable<VistaPreviaSireci> {
    return this.http.get<VistaPreviaSireci>(`${this.url}/${anio}/${mes}/vista-previa`);
  }

  /**
   * Genera el periodo o vuelve a generar el último (reemplaza sus filas). 400 si es un mes futuro o
   * anterior al último generado. Genera los dos formularios y responde cuántos contratos (F5.2) y
   * convenios (F5.4) entraron, con las advertencias; sin ninguno no guarda nada.
   */
  generar(anio: number, mes: number): Observable<PeriodoSireci> {
    return this.http.post<PeriodoSireci>(`${this.url}/${anio}/${mes}`, null);
  }

  /**
   * El formulario en Excel (.xlsx), armado con lo guardado al generar. Un formulario sin filas en el
   * periodo sale con la fila "2 NO" (se rinde cada mes).
   */
  descargarExcel(anio: number, mes: number, formulario: FormularioSireci = 'F5_2'): Observable<Blob> {
    return this.http.get(`${this.url}/${anio}/${mes}/excel`, { params: { formulario }, responseType: 'blob' });
  }

  /** Descarga el Excel y lo entrega al navegador como "SIRECI-F5.2-AAAA-MM.xlsx" o "SIRECI-F5.4-…". */
  guardarExcel(anio: number, mes: number, formulario: FormularioSireci = 'F5_2'): Observable<void> {
    return this.descargarExcel(anio, mes, formulario).pipe(
      map((excel) => guardarArchivo(excel, nombreExcel(anio, mes, formulario))),
    );
  }
}
