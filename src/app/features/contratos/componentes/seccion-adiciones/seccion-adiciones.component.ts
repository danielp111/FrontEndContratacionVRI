import { Component, DestroyRef, ElementRef, computed, inject, input, model, output, signal, viewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Modal } from 'bootstrap';

import { aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { CatalogoItem } from '@features/maestros/catalogos/modelos/catalogo';
import { formatearFecha, formatearNumero, formatearPesos } from '@shared/utilidades/formato';
import { pesosEnteros, entero, textoONulo, textoRecortado } from '@shared/utilidades/validadores';

import {
  DATOS_TIPO_ADICION,
  LIMITES_CONTRATO,
  LIMITES_MODIFICACION,
  Modificacion,
  ModificacionPeticion,
} from '../../modelos/contrato';
import { ContratoService } from '../../servicios/contrato.service';
import { BotonObservacionesComponent } from '../observaciones/boton-observaciones.component';

type CampoAdicion = 'tipoAdicionId' | 'valor' | 'dias' | 'fecha' | 'documento' | 'observacion';

/**
 * Adiciones (otrosíes) del contrato (`/api/contratos/{id}/modificaciones`). Se guardan aparte del
 * formulario principal, al momento, y solo en contratos suscritos. Cambian el valor final, el plazo
 * total y el saldo: tras cada cambio se emite `cambio` para que la página recalcule el resumen.
 * El backend rechaza la corrección o el borrado que dejaría el saldo negativo.
 */
@Component({
  selector: 'app-seccion-adiciones',
  imports: [ReactiveFormsModule, BotonObservacionesComponent],
  templateUrl: './seccion-adiciones.component.html',
  styleUrl: './seccion-adiciones.component.scss',
})
export class SeccionAdicionesComponent {
  readonly contratoId = input.required<number>();
  /** Ítems del catálogo TIPO_ADICION (activos e inactivos). */
  readonly tiposAdicion = input<CatalogoItem[]>([]);
  readonly editable = input(true);
  /** Fecha de suscripción guardada (AAAA-MM-DD): sin ella no se registran adiciones. */
  readonly fechaSuscripcion = input<string | null>(null);
  readonly modificaciones = model.required<Modificacion[]>();
  /** Se registró, corrigió o borró una adición: hay que recalcular el resumen del contrato. */
  readonly cambio = output<void>();

  private readonly servicio = inject(ContratoService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearPesos = formatearPesos;
  protected readonly formatearNumero = formatearNumero;
  protected readonly limites = LIMITES_MODIFICACION;

  protected readonly formulario = new FormGroup({
    tipoAdicionId: new FormControl<number | null>(null, Validators.required),
    valor: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.max(LIMITES_CONTRATO.valorMaximo),
      pesosEnteros,
    ]),
    dias: new FormControl<number | null>(null, [Validators.required, Validators.min(1), entero]),
    fecha: new FormControl('', {
      nonNullable: true,
      validators: [
        Validators.required,
        // No antes de la suscripción (el backend lo vuelve a validar).
        (c) => {
          const suscripcion = this.fechaSuscripcion();
          return c.value && suscripcion && c.value < suscripcion ? { anteriorSuscripcion: true } : null;
        },
      ],
    }),
    documento: new FormControl('', {
      nonNullable: true,
      validators: textoRecortado({ obligatorio: false, max: LIMITES_MODIFICACION.documento }),
    }),
    observacion: new FormControl('', {
      nonNullable: true,
      validators: textoRecortado({ obligatorio: false, max: LIMITES_MODIFICACION.observacion }),
    }),
  });

  /** null: cerrado; 0: registrando; id: corrigiendo esa adición. */
  protected readonly editando = signal<number | null>(null);
  protected readonly guardando = signal(false);
  protected readonly intento = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly advertencias = signal<string[]>([]);
  /** Adición que se va a borrar (abre la confirmación). */
  protected readonly porBorrar = signal<Modificacion | null>(null);
  protected readonly borrando = signal(false);
  protected readonly errorBorrar = signal<string | null>(null);
  /** Tipo elegido en el formulario, como señal para mostrar u ocultar valor y días. */
  protected readonly tipoElegido = signal<number | null>(null);

  protected readonly suscrito = computed(() => !!this.fechaSuscripcion());
  protected readonly puedeRegistrar = computed(() => this.editable() && this.suscrito());
  /** Tipos que se pueden registrar: los activos más el de la adición que se corrige. */
  protected readonly tipos = computed(() => {
    const actual = this.modificaciones().find((m) => m.id === this.editando())?.tipoAdicionId ?? null;
    return this.tiposAdicion()
      .filter((t) => t.codigo in DATOS_TIPO_ADICION && (t.activo || t.id === actual))
      .map((t) => ({ id: t.id, etiqueta: t.etiqueta + (t.activo ? '' : ' (inactivo)') }));
  });
  /** Qué datos pide el tipo elegido (valor, días o los dos). */
  protected readonly pide = computed(() => {
    const codigo = this.tiposAdicion().find((t) => t.id === this.tipoElegido())?.codigo;
    return (codigo && DATOS_TIPO_ADICION[codigo]) || { valor: false, dias: false };
  });
  protected readonly totalValor = computed(() => this.modificaciones().reduce((suma, m) => suma + (m.valor ?? 0), 0));
  protected readonly totalDias = computed(() => this.modificaciones().reduce((suma, m) => suma + (m.dias ?? 0), 0));

  private readonly modalBorrar = viewChild<ElementRef<HTMLElement>>('modalBorrar');
  private modal?: Modal;
  /** Evento que cierra la animación en curso del modal (abriendo o cerrando), o null si está quieto. */
  private finAnimacion: 'shown.bs.modal' | 'hidden.bs.modal' | null = null;

  constructor() {
    this.formulario.controls.tipoAdicionId.valueChanges.subscribe((id) => {
      this.tipoElegido.set(id);
      this.ajustarCampos();
    });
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

  // ------------------------------------------------------------------ formulario

  protected agregar(): void {
    this.formulario.reset({ tipoAdicionId: null, valor: null, dias: null, fecha: '', documento: '', observacion: '' });
    this.abrirFormulario(0);
  }

  protected editar(m: Modificacion): void {
    this.formulario.reset({
      tipoAdicionId: m.tipoAdicionId,
      valor: m.valor,
      dias: m.dias,
      fecha: m.fecha,
      documento: m.documento ?? '',
      observacion: m.observacion ?? '',
    });
    this.abrirFormulario(m.id);
  }

  protected cancelar(): void {
    this.editando.set(null);
  }

  /** Dentro del formulario del contrato, Enter no debe guardar el contrato (salvo en la observación). */
  protected evitarEnvio(evento: Event): void {
    if (!(evento.target instanceof HTMLTextAreaElement)) {
      evento.preventDefault();
    }
  }

  protected mensajeError(campo: CampoAdicion): string | null {
    const c = this.formulario.controls[campo];
    if (!c.errors || !(this.intento() || c.touched)) {
      return null;
    }
    const e = c.errors;
    switch (campo) {
      case 'tipoAdicionId':
        return 'Elija el tipo de adición.';
      case 'valor':
        if (e['required']) return 'Escriba el valor de la adición.';
        if (e['min']) return 'El valor debe ser mayor que cero.';
        if (e['max']) return 'El valor es demasiado grande.';
        return 'Escriba el valor en pesos, sin centavos.';
      case 'dias':
        if (e['required']) return 'Escriba los días de la prórroga.';
        if (e['min']) return 'Los días deben ser al menos 1.';
        return 'Escriba un número entero de días.';
      case 'fecha':
        return e['required']
          ? 'Escriba la fecha del otrosí.'
          : `No puede ser anterior a la suscripción del contrato (${formatearFecha(this.fechaSuscripcion())}).`;
      default:
        return `Admite máximo ${(e['maxlength'] as { requiredLength: number }).requiredLength} caracteres.`;
    }
  }

  protected guardar(): void {
    this.intento.set(true);
    this.errorServidor.set(null);
    const id = this.editando();
    if (this.formulario.invalid || id === null || this.guardando()) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const pide = this.pide();
    const peticion: ModificacionPeticion = {
      tipoAdicionId: v.tipoAdicionId!,
      valor: pide.valor ? v.valor : null,
      dias: pide.dias ? v.dias : null,
      fecha: v.fecha,
      documento: textoONulo(v.documento),
      observacion: textoONulo(v.observacion),
    };
    this.guardando.set(true);
    const solicitud =
      id === 0
        ? this.servicio.crearModificacion(this.contratoId(), peticion)
        : this.servicio.actualizarModificacion(this.contratoId(), id, peticion);
    solicitud.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.editando.set(null);
        this.advertencias.set(guardada.advertencias ?? []);
        this.modificaciones.update((lista) =>
          (id === 0 ? [...lista, guardada] : lista.map((m) => (m.id === guardada.id ? guardada : m))).sort(
            (a, b) => a.fecha.localeCompare(b.fecha) || a.id - b.id,
          ),
        );
        this.notificaciones.exito(
          id === 0 ? 'Adición registrada' : 'Adición corregida',
          `${this.describir(guardada)}. El valor final, el plazo y el saldo se recalcularon.`,
        );
        this.cambio.emit();
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.errorServidor.set(aErrorRespuesta(error).mensaje);
      },
    });
  }

  /** "Otrosí del 15/03/2026: $1.000.000 y 30 días". */
  protected describir(m: Modificacion): string {
    return `Otrosí del ${formatearFecha(m.fecha)}: ${this.cantidades(m)}`;
  }

  /** "$1.000.000 y 30 días", "$1.000.000" o "30 días". */
  protected cantidades(m: Modificacion): string {
    const dias = m.dias === null ? null : `${formatearNumero(m.dias)} ${m.dias === 1 ? 'día' : 'días'}`;
    return [m.valor === null ? null : formatearPesos(m.valor), dias].filter(Boolean).join(' y ');
  }

  private abrirFormulario(id: number): void {
    this.tipoElegido.set(this.formulario.controls.tipoAdicionId.value);
    this.ajustarCampos();
    this.intento.set(false);
    this.errorServidor.set(null);
    this.advertencias.set([]);
    this.editando.set(id);
  }

  /** Valor y días solo se piden (y se validan) si el tipo los lleva. */
  private ajustarCampos(): void {
    const pide = this.pide();
    const { valor, dias } = this.formulario.controls;
    for (const [control, activo] of [
      [valor, pide.valor],
      [dias, pide.dias],
    ] as const) {
      if (activo) {
        control.enable({ emitEvent: false });
      } else {
        control.setValue(null, { emitEvent: false });
        control.disable({ emitEvent: false });
      }
    }
  }

  // ------------------------------------------------------------------ borrar

  protected abrirBorrar(m: Modificacion): void {
    this.porBorrar.set(m);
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
    const m = this.porBorrar();
    if (!m || this.borrando()) {
      return;
    }
    this.borrando.set(true);
    this.servicio.eliminarModificacion(this.contratoId(), m.id).subscribe({
      next: () => {
        this.borrando.set(false);
        this.modal?.hide();
        if (this.editando() === m.id) {
          this.editando.set(null);
        }
        this.advertencias.set([]);
        this.modificaciones.update((lista) => lista.filter((x) => x.id !== m.id));
        this.notificaciones.exito('Adición borrada', `${this.describir(m)}. El valor final, el plazo y el saldo se recalcularon.`);
        this.cambio.emit();
      },
      error: (error: unknown) => {
        this.borrando.set(false);
        this.errorBorrar.set(aErrorRespuesta(error).mensaje);
      },
    });
  }
}
