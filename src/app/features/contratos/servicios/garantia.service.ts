import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, shareReplay, throwError } from 'rxjs';

import { environment } from '@env/environment';

import { OpcionSireci } from '../modelos/contrato';

/**
 * Listas oficiales del SIRECI para las pólizas, de solo lectura (`/api/tipos-garantia` y
 * `/api/riesgos-asegurados`, ordenadas por código, para los tres roles). No cambian: cada una se pide
 * una sola vez y se reutiliza. Si la petición falla no se guarda, y la siguiente vuelve a pedirla.
 */
@Injectable({ providedIn: 'root' })
export class GarantiaService {
  private readonly http = inject(HttpClient);

  private tipos$: Observable<OpcionSireci[]> | null = null;
  private riesgos$: Observable<OpcionSireci[]> | null = null;

  /** Los 6 tipos de garantía. */
  tiposGarantia(): Observable<OpcionSireci[]> {
    this.tipos$ ??= this.cargar('tipos-garantia', () => (this.tipos$ = null));
    return this.tipos$;
  }

  /** Las 54 combinaciones de riesgos asegurados. */
  riesgosAsegurados(): Observable<OpcionSireci[]> {
    this.riesgos$ ??= this.cargar('riesgos-asegurados', () => (this.riesgos$ = null));
    return this.riesgos$;
  }

  private cargar(ruta: string, olvidar: () => void): Observable<OpcionSireci[]> {
    return this.http.get<OpcionSireci[]>(`${environment.apiUrl}/${ruta}`).pipe(
      catchError((error: unknown) => {
        olvidar();
        return throwError(() => error);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
  }
}
