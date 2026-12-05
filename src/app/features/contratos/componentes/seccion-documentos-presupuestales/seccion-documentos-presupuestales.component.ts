import { Component, DestroyRef, ElementRef, computed, inject, input, model, signal, viewChild } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Modal } from 'bootstrap';

import { aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { formatearFecha, formatearPesos } from '@shared/utilidades/formato';
import { pesosEnteros, textoRecortado } from '@shared/utilidades/validadores';

import {
  DocumentoPresupuestal,
  DocumentoPresupuestalPeticion,
  LIMITES_CONTRATO,
  LIMITES_DOCUMENTO_PRESUPUESTAL,
  TipoDocumentoPresupuestal,
} from '../../modelos/contrato';
import { ContratoService } from '../../servicios/contrato.service';
import { BotonObservacionesComponent } from '../observaciones/boton-observaciones.component';

type CampoDocumento = 'numero' | 'valor' | 'fecha';

/** Número como lo guarda el backend: sin espacios sobrantes y en mayúsculas. */
function normalizarNumero(numero: string): string {
  return numero.trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * CDP o RP del contrato (`/api/contratos/{id}/cdp` o `/rp`): misma forma y reglas, el `tipo` dice
 * cuál. Se guardan aparte del formulario principal, al momento, en cualquier estado salvo anulado.
 * El número es único por contrato; valor y fecha son opcionales (los migrados del Excel solo traen
 * el número). Al guardar un CDP, el backend avisa si la suma de los CDP no cubre el valor final.
 * La suscripción exige al menos un CDP y el inicio al menos un RP: el backend no deja borrar el único
 * CDP de un contrato suscrito ni el único RP de uno con fecha de inicio (el rechazo se ve en la ventana).
 */
@Component({
  selector: 'app-seccion-documentos-presupuestales',
  imports: [ReactiveFormsModule, BotonObservacionesComponent],
  templateUrl: './seccion-documentos-presupuestales.component.html',
  styleUrl: './seccion-documentos-presupuestales.component.scss',
})
export class SeccionDocumentosPresupuestalesComponent {
  readonly contratoId = input.required<number>();
  readonly tipo = input.required<TipoDocumentoPresupuestal>();
  readonly editable = input(true);
  readonly documentos = model.required<DocumentoPresupuestal[]>();

  private readonly servicio = inject(ContratoService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearPesos = formatearPesos;
  protected readonly limites = LIMITES_DOCUMENTO_PRESUPUESTAL;

  /** "CDP" o "RP": en etiquetas, mensajes y en el código del campo observable. */
  protected readonly sigla = computed(() => (this.tipo() === 'cdp' ? 'CDP' : 'RP'));

  protected readonly formulario = new FormGroup({
    numero: new FormControl('', {
      nonNullable: true,
      validators: [
        textoRecortado({ obligatorio: true, max: LIMITES_DOCUMENTO_PRESUPUESTAL.numero }),
        (c: AbstractControl<string>) => this.validarRepetido(c),
      ],
    }),
    valor: new FormControl<number | null>(null, [
      Validators.min(0.01),
      Validators.max(LIMITES_CONTRATO.valorMaximo),
      pesosEnteros,
    ]),
    fecha: new FormControl('', { nonNullable: true }),
  });

  /** null: cerrado; 0: registrando; id: corrigiendo ese documento. */
  protected readonly editando = signal<number | null>(null);
  protected readonly guardando = signal(false);
  protected readonly intento = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly advertencias = signal<string[]>([]);
  protected readonly porBorrar = signal<DocumentoPresupuestal | null>(null);
  protected readonly borrando = signal(false);
  protected readonly errorBorrar = signal<string | null>(null);

  /** Suma de los valores registrados (los documentos sin valor no suman). */
  protected readonly total = computed(() => this.documentos().reduce((suma, d) => suma + (d.valor ?? 0), 0));
  protected readonly conValor = computed(() => this.documentos().filter((d) => d.valor !== null).length);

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

  // ------------------------------------------------------------------ formulario

  protected agregar(): void {
    this.formulario.reset({ numero: '', valor: null, fecha: '' });
    this.abrirFormulario(0);
  }

  protected editar(d: DocumentoPresupuestal): void {
    this.formulario.reset({ numero: d.numero, valor: d.valor, fecha: d.fecha ?? '' });
    this.abrirFormulario(d.id);
  }

  protected cancelar(): void {
    this.editando.set(null);
  }

  /** Dentro del formulario del contrato, Enter no debe guardar el contrato. */
  protected evitarEnvio(evento: Event): void {
    evento.preventDefault();
  }

  protected mensajeError(campo: CampoDocumento): string | null {
    const c = this.formulario.controls[campo];
    if (!c.errors || !(this.intento() || c.touched)) {
      return null;
    }
    const e = c.errors;
    switch (campo) {
      case 'numero':
        if (e['required']) return `Escriba el número del ${this.sigla()}.`;
        if (e['repetido']) return `El contrato ya tiene el ${this.sigla()} ${normalizarNumero(c.value as string)}.`;
        return `Admite máximo ${LIMITES_DOCUMENTO_PRESUPUESTAL.numero} caracteres.`;
      case 'valor':
        if (e['min']) return 'El valor debe ser mayor que cero. Si no lo conoce, déjelo vacío.';
        if (e['max']) return 'El valor es demasiado grande.';
        return 'Escriba el valor en pesos, sin centavos.';
      default:
        return 'Escriba una fecha válida.';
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
    const peticion: DocumentoPresupuestalPeticion = {
      numero: v.numero.trim(),
      valor: v.valor ?? null,
      fecha: v.fecha || null,
    };
    this.guardando.set(true);
    const solicitud =
      id === 0
        ? this.servicio.crearDocumento(this.contratoId(), this.tipo(), peticion)
        : this.servicio.actualizarDocumento(this.contratoId(), this.tipo(), id, peticion);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.editando.set(null);
        this.advertencias.set(guardado.advertencias ?? []);
        this.documentos.update((lista) =>
          id === 0 ? [...lista, guardado] : lista.map((d) => (d.id === guardado.id ? guardado : d)),
        );
        this.notificaciones.exito(
          `${this.sigla()} ${id === 0 ? 'registrado' : 'corregido'}`,
          `${this.sigla()} ${guardado.numero}${guardado.valor !== null ? ` por ${formatearPesos(guardado.valor)}` : ''}.`,
        );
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
    this.advertencias.set([]);
    this.editando.set(id);
    // El reset validó el número antes de saber qué documento se corrige (lo daría por repetido).
    this.formulario.controls.numero.updateValueAndValidity();
  }

  /** Número ya registrado en otro documento del mismo tipo (el backend responde 409). */
  private validarRepetido(c: AbstractControl<string>): ValidationErrors | null {
    const numero = normalizarNumero(c.value ?? '');
    if (!numero) {
      return null;
    }
    const repetido = this.documentos().some((d) => d.id !== this.editando() && normalizarNumero(d.numero) === numero);
    return repetido ? { repetido: true } : null;
  }

  // ------------------------------------------------------------------ borrar

  protected abrirBorrar(d: DocumentoPresupuestal): void {
    this.porBorrar.set(d);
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
    const d = this.porBorrar();
    if (!d || this.borrando()) {
      return;
    }
    this.borrando.set(true);
    this.servicio.eliminarDocumento(this.contratoId(), this.tipo(), d.id).subscribe({
      next: () => {
        this.borrando.set(false);
        this.modal?.hide();
        if (this.editando() === d.id) {
          this.editando.set(null);
        }
        this.advertencias.set([]);
        this.documentos.update((lista) => lista.filter((x) => x.id !== d.id));
        this.notificaciones.exito(`${this.sigla()} borrado`, `Se borró el ${this.sigla()} ${d.numero} del contrato.`);
      },
      error: (error: unknown) => {
        this.borrando.set(false);
        this.errorBorrar.set(aErrorRespuesta(error).mensaje);
      },
    });
  }
}
