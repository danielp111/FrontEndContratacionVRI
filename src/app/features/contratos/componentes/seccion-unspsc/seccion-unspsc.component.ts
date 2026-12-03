import { Component, inject, input, model, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

import { CodigoUnspsc, PATRON_UNSPSC, limpiarUnspsc } from '../../modelos/contrato';
import { ContratoService } from '../../servicios/contrato.service';
import { BotonObservacionesComponent } from '../observaciones/boton-observaciones.component';

/**
 * Códigos UNSPSC del contrato (`/api/contratos/{id}/unspsc`): el abogado (o el administrador) los
 * escribe; 8 dígitos, sin repetir en el contrato. La suscripción exige al menos uno, y el backend no
 * deja quitar el único de un contrato suscrito (el rechazo se muestra junto al campo). Se guardan al
 * momento, aparte del formulario principal, y no se corrigen: se quitan y se agregan de nuevo. Quitar
 * no pide confirmación porque se deshace volviendo a agregarlo.
 */
@Component({
  selector: 'app-seccion-unspsc',
  imports: [ReactiveFormsModule, BotonObservacionesComponent],
  templateUrl: './seccion-unspsc.component.html',
  styleUrl: './seccion-unspsc.component.scss',
})
export class SeccionUnspscComponent {
  readonly contratoId = input.required<number>();
  readonly editable = input(true);
  readonly codigos = model.required<CodigoUnspsc[]>();

  private readonly servicio = inject(ContratoService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly codigo = new FormControl('', { nonNullable: true });
  protected readonly agregando = signal(false);
  /** Id del código que se está quitando. */
  protected readonly quitando = signal<number | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    // El mensaje se refiere a lo que se escribió: al cambiarlo, deja de aplicar.
    this.codigo.valueChanges.subscribe(() => this.error.set(null));
  }

  /** Con Enter agrega el código en lugar de enviar el formulario del contrato. */
  protected agregar(evento?: Event): void {
    evento?.preventDefault();
    if (this.agregando()) {
      return;
    }
    const codigo = limpiarUnspsc(this.codigo.value);
    const problema = !codigo
      ? 'Escriba el código UNSPSC.'
      : !PATRON_UNSPSC.test(codigo)
        ? 'El código UNSPSC tiene 8 dígitos, sin letras ni puntos. Por ejemplo, 80111600.'
        : this.codigos().some((u) => u.codigo === codigo)
          ? `El contrato ya tiene el código ${codigo}.`
          : null;
    if (problema) {
      this.error.set(problema);
      return;
    }
    this.agregando.set(true);
    this.servicio.agregarUnspsc(this.contratoId(), codigo).subscribe({
      next: (agregado) => {
        this.agregando.set(false);
        this.codigos.update((lista) => [...lista, agregado].sort((a, b) => a.codigo.localeCompare(b.codigo)));
        this.codigo.setValue('');
        this.notificaciones.exito('Código UNSPSC agregado', `Se agregó el código ${agregado.codigo} al contrato.`);
      },
      error: (error: unknown) => {
        this.agregando.set(false);
        this.error.set(aErrorRespuesta(error).mensaje);
      },
    });
  }

  protected quitar(u: CodigoUnspsc): void {
    if (this.quitando() !== null) {
      return;
    }
    this.quitando.set(u.id);
    this.error.set(null);
    this.servicio.eliminarUnspsc(this.contratoId(), u.id).subscribe({
      next: () => {
        this.quitando.set(null);
        this.codigos.update((lista) => lista.filter((x) => x.id !== u.id));
        this.notificaciones.exito('Código UNSPSC quitado', `Se quitó el código ${u.codigo} del contrato.`);
      },
      error: (error: unknown) => {
        this.quitando.set(null);
        this.error.set(aErrorRespuesta(error).mensaje);
      },
    });
  }
}
