import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';

/**
 * Avisa que el backend rechazó un cambio porque el contrato está suspendido (409 `GC-0013`). Lo
 * emite `contratoSuspendidoInterceptor` con el id del contrato de la URL; las pantallas que lo
 * tienen abierto (expediente, pagos) lo recargan para mostrar el estado y la suspensión vigentes.
 * Pasa cuando la suspensión empezó mientras la pantalla estaba abierta.
 */
@Injectable({ providedIn: 'root' })
export class ContratoSuspendidoService {
  private readonly rechazos = new Subject<number>();

  /** Id del contrato cuyo cambio se rechazó. */
  readonly rechazado$: Observable<number> = this.rechazos.asObservable();

  avisar(contratoId: number): void {
    this.rechazos.next(contratoId);
  }
}
