import { Component, computed, DestroyRef, ElementRef, inject, input, model, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Modal } from 'bootstrap';

import { aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { formatearFecha, formatearFechaHora } from '@shared/utilidades/formato';
import { textoONulo, textoRecortado } from '@shared/utilidades/validadores';

import { LIMITES_SUSPENSION, Suspension, SuspensionPeticion, diaAnterior, diasSuspension } from '../../modelos/suspension';
import { SuspensionService } from '../../servicios/suspension.service';

type CampoSuspension = 'fechaInicio' | 'fechaFin' | 'motivo';

/**
 * Suspensiones del contrato (`/api/contratos/{id}/suspensiones`). Se guardan al momento, aparte del
 * formulario del contrato. Las registran, corrigen y borran el ADMIN y el abogado responsable, solo
 * con el contrato en ejecución o suspendido (desde el inicio y antes de la terminación); el resto
 * las consulta. Aquí se validan las fechas obligatorias, el orden y el inicio del contrato; los
 * cruces entre suspensiones (409) y los pagos dentro del periodo (400) los valida el backend.
 */
@Component({
  selector: 'app-seccion-suspensiones',
  imports: [ReactiveFormsModule],
  templateUrl: './seccion-suspensiones.component.html',
  styleUrl: './seccion-suspensiones.component.scss',
})
export class SeccionSuspensionesComponent {
  readonly contratoId = input.required<number>();
  /** Fecha de inicio del contrato (AAAA-MM-DD): ninguna suspensión empieza antes. */
  readonly fechaInicioContrato = input<string | null>(null);
  /** Fecha de terminación del contrato (AAAA-MM-DD), si ya está registrada: la suspensión termina antes. */
  readonly fechaTerminacionContrato = input<string | null>(null);
  /** El usuario puede escribir y el contrato admite suspensiones. */
  readonly editable = input(false);
  /** Texto cuando no se puede escribir (por qué). */
  readonly motivoSoloLectura = input<string | null>(null);
  readonly suspensiones = model.required<Suspension[]>();
  /** Se registró, corrigió o borró una: el estado del contrato puede haber cambiado. */
  readonly cambio = output<void>();

  private readonly servicio = inject(SuspensionService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearFechaHora = formatearFechaHora;
  protected readonly limites = LIMITES_SUSPENSION;

  /** Último día que puede ocupar una suspensión: el anterior a la terminación del contrato. */
  protected readonly ultimoDia = computed(() => {
    const terminacion = this.fechaTerminacionContrato();
    return terminacion ? diaAnterior(terminacion) : null;
  });

  protected readonly formulario = new FormGroup({
    fechaInicio: new FormControl('', { nonNullable: true, validators: Validators.required }),
    fechaFin: new FormControl('', { nonNullable: true, validators: Validators.required }),
    motivo: new FormControl('', {
      nonNullable: true,
      validators: textoRecortado({ obligatorio: false, max: LIMITES_SUSPENSION.motivo }),
    }),
  });

  /** null: cerrado; 0: registrando; id: corrigiendo esa suspensión. */
  protected readonly editando = signal<number | null>(null);
  protected readonly guardando = signal(false);
  protected readonly intento = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly porBorrar = signal<Suspension | null>(null);
  protected readonly borrando = signal(false);
  protected readonly errorBorrar = signal<string | null>(null);

  private readonly modalBorrar = viewChild<ElementRef<HTMLElement>>('modalBorrar');
  private modal?: Modal;
  /** Evento que cierra la animación en curso del modal (abriendo o cerrando), o null si está quieto. */
  private finAnimacion: 'shown.bs.modal' | 'hidden.bs.modal' | null = null;

  constructor() {
    // Bootstrap falla si el modal se descarta a mitad de una animación: en ese caso, al terminarla.
    inject(DestroyRef).onDestroy(() => {
      const elemento = this.modalBorrar()?.nativeElement;
      if (this.modal && elemento && this.finAnimacion) {
        elemento.addEventListener(this.finAnimacion, () => this.modal?.dispose(), { once: true });
      } else {
        this.modal?.dispose();
      }
    });
  }

  /** Días del periodo escrito, para mostrarlos mientras se llena. */
  protected diasEscritos(): number | null {
    const { fechaInicio, fechaFin } = this.formulario.getRawValue();
    return diasSuspension(fechaInicio, fechaFin);
  }

  // ------------------------------------------------------------------ formulario

  protected agregar(): void {
    this.formulario.reset({ fechaInicio: '', fechaFin: '', motivo: '' });
    this.abrirFormulario(0);
  }

  protected editar(s: Suspension): void {
    this.formulario.reset({ fechaInicio: s.fechaInicio, fechaFin: s.fechaFin, motivo: s.motivo ?? '' });
    this.abrirFormulario(s.id);
  }

  protected cancelar(): void {
    this.editando.set(null);
  }

  /** Dentro del formulario del contrato, Enter no debe guardar el contrato. */
  protected evitarEnvio(evento: Event): void {
    evento.preventDefault();
  }

  protected mensajeError(campo: CampoSuspension): string | null {
    const c = this.formulario.controls[campo];
    if (!(this.intento() || c.touched)) {
      return null;
    }
    const e = c.errors;
    const { fechaInicio, fechaFin } = this.formulario.getRawValue();
    switch (campo) {
      case 'fechaInicio': {
        if (e?.['required']) return 'Escriba la fecha de inicio de la suspensión.';
        const inicioContrato = this.fechaInicioContrato();
        if (inicioContrato && fechaInicio < inicioContrato) {
          return `No puede ser anterior al inicio del contrato (${formatearFecha(inicioContrato)}).`;
        }
        return null;
      }
      case 'fechaFin':
        if (e?.['required']) return 'Escriba la fecha de fin de la suspensión.';
        if (fechaInicio && fechaFin < fechaInicio) return 'No puede ser anterior a la fecha de inicio de la suspensión.';
        if (this.fechaTerminacionContrato() && fechaFin >= this.fechaTerminacionContrato()!) {
          return `Debe terminar antes de la terminación efectiva del contrato (${formatearFecha(this.fechaTerminacionContrato())}).`;
        }
        return null;
      default:
        return e?.['maxlength'] ? `El motivo admite máximo ${LIMITES_SUSPENSION.motivo} caracteres.` : null;
    }
  }

  private hayErrores(): boolean {
    return (['fechaInicio', 'fechaFin', 'motivo'] as const).some((c) => this.mensajeError(c) !== null);
  }

  protected guardar(): void {
    this.intento.set(true);
    this.errorServidor.set(null);
    const id = this.editando();
    if (id === null || this.guardando() || this.formulario.invalid || this.hayErrores()) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const peticion: SuspensionPeticion = { fechaInicio: v.fechaInicio, fechaFin: v.fechaFin, motivo: textoONulo(v.motivo) };
    this.guardando.set(true);
    const solicitud =
      id === 0
        ? this.servicio.crear(this.contratoId(), peticion)
        : this.servicio.actualizar(this.contratoId(), id, peticion);
    solicitud.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.editando.set(null);
        // La más reciente primero, como la lista del backend.
        this.suspensiones.update((lista) =>
          [...lista.filter((s) => s.id !== guardada.id), guardada].sort((a, b) => b.fechaInicio.localeCompare(a.fechaInicio)),
        );
        this.notificaciones.exito(
          id === 0 ? 'Suspensión registrada' : 'Suspensión corregida',
          `Del ${formatearFecha(guardada.fechaInicio)} al ${formatearFecha(guardada.fechaFin)} (${guardada.dias} ${guardada.dias === 1 ? 'día' : 'días'}).`,
        );
        this.cambio.emit();
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.errorServidor.set(aErrorRespuesta(error).mensaje);
      },
    });
  }

  private abrirFormulario(id: number): void {
    this.intento.set(false);
    this.errorServidor.set(null);
    this.editando.set(id);
  }

  // ------------------------------------------------------------------ borrar

  protected abrirBorrar(s: Suspension): void {
    this.porBorrar.set(s);
    this.errorBorrar.set(null);
    const elemento = this.modalBorrar()?.nativeElement;
    if (!elemento) {
      return;
    }
    if (!this.modal) {
      this.modal = new Modal(elemento);
      elemento.addEventListener('show.bs.modal', () => (this.finAnimacion = 'shown.bs.modal'));
      elemento.addEventListener('hide.bs.modal', () => (this.finAnimacion = 'hidden.bs.modal'));
      elemento.addEventListener('shown.bs.modal', () => (this.finAnimacion = null));
      elemento.addEventListener('hidden.bs.modal', () => (this.finAnimacion = null));
    }
    this.modal.show();
  }

  protected borrar(): void {
    const s = this.porBorrar();
    if (!s || this.borrando()) {
      return;
    }
    this.borrando.set(true);
    this.servicio.eliminar(this.contratoId(), s.id).subscribe({
      next: () => {
        this.borrando.set(false);
        this.modal?.hide();
        if (this.editando() === s.id) {
          this.editando.set(null);
        }
        this.suspensiones.update((lista) => lista.filter((x) => x.id !== s.id));
        this.notificaciones.exito(
          'Suspensión borrada',
          `Se borró la suspensión del ${formatearFecha(s.fechaInicio)} al ${formatearFecha(s.fechaFin)}.`,
        );
        this.cambio.emit();
      },
      error: (error: unknown) => {
        this.borrando.set(false);
        this.errorBorrar.set(aErrorRespuesta(error).mensaje);
      },
    });
  }
}
