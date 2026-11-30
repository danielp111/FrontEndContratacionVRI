import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { textoRecortado } from '@shared/utilidades/validadores';

import {
  AmbitoClase,
  CODIGO_NO_DILIGENCIA,
  CODIGO_SIRECI_MAX,
  ClaseContrato,
  ETIQUETAS_AMBITO,
  NOMBRE_CLASE_MAX,
} from '../../modelos/clase-contrato';
import { ClaseContratoService } from '../../servicios/clase-contrato.service';

type Campo = 'ambito' | 'codigoSireci' | 'nombre';
const CAMPOS: readonly Campo[] = ['ambito', 'codigoSireci', 'nombre'];

/** Código SIRECI: entero positivo, distinto de 99999998 (que es del reporte, no una clase). */
function codigoSireciValido(control: AbstractControl<number | null>): ValidationErrors | null {
  const valor = control.value;
  if (valor === null || valor === undefined) {
    return { required: true };
  }
  if (!Number.isInteger(valor) || valor <= 0 || valor > CODIGO_SIRECI_MAX) {
    return { codigo: true };
  }
  return valor === CODIGO_NO_DILIGENCIA ? { noDiligencia: true } : null;
}

/**
 * Crear (`/catalogos/clases-contrato/nueva`) o editar (`…/:id/editar`) una clase SIRECI.
 * Al editar solo cambia el nombre: el código y el ámbito son oficiales y no cambian.
 */
@Component({
  selector: 'app-clase-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './clase-formulario.component.html',
  styleUrl: './clase-formulario.component.scss',
})
export class ClaseFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(ClaseContratoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);

  protected readonly nombreMax = NOMBRE_CLASE_MAX;
  protected readonly etiquetasAmbito = ETIQUETAS_AMBITO;

  protected readonly formulario = new FormGroup({
    ambito: new FormControl<AmbitoClase | null>(null, {
      validators: [(c: AbstractControl) => (c.value ? null : { required: true })],
    }),
    codigoSireci: new FormControl<number | null>(null, { validators: [codigoSireciValido] }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: NOMBRE_CLASE_MAX })],
    }),
  });

  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  /** "23 PRESTACIÓN DE SERVICIOS", como se verá en los selectores del contrato. */
  protected readonly vistaPrevia = computed(() => {
    const { codigoSireci, nombre } = this.valores();
    const limpio = nombre.trim();
    return codigoSireci && limpio ? `${codigoSireci} ${limpio}` : null;
  });

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly clase = signal<ClaseContrato | null>(null);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  private readonly intentos = signal(0);

  private readonly campoAmbito = viewChild<ElementRef<HTMLInputElement>>('campoAmbito');
  private readonly campoCodigo = viewChild<ElementRef<HTMLInputElement>>('campoCodigo');
  private readonly campoNombre = viewChild<ElementRef<HTMLInputElement>>('campoNombre');

  ngOnInit(): void {
    if (!this.esEdicion()) {
      return;
    }
    this.formulario.controls.ambito.disable();
    this.formulario.controls.codigoSireci.disable();
    const id = this.idNumerico();
    if (id === null) {
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a una clase de contrato. Vuelva al listado y elíjala de nuevo.',
      });
    } else {
      this.cargarClase(id);
    }
  }

  protected cargarClase(id: number): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.consultar(id).subscribe({
      next: (clase) => {
        this.clase.set(clase);
        this.formulario.setValue({ ambito: clase.ambito, codigoSireci: clase.codigoSireci, nombre: clase.nombre });
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected reintentarCarga(): void {
    const id = this.idNumerico();
    if (id !== null) {
      this.cargarClase(id);
    }
  }

  /** Mensaje de error del campo, o null. Primero el del servidor; luego los de los validadores. */
  protected mensajeError(campo: Campo): string | null {
    this.intentos();
    const control: AbstractControl = this.formulario.controls[campo];
    if (control.disabled || control.valid || !control.touched) {
      return null;
    }
    const errores = control.errors ?? {};
    if (errores['servidor']) {
      return errores['servidor'] as string;
    }
    switch (campo) {
      case 'ambito':
        return 'Elija si la clase es de contrato o de convenio.';
      case 'codigoSireci':
        if (errores['required']) return 'Escriba el código SIRECI de la clase.';
        if (errores['noDiligencia']) {
          return `El código ${CODIGO_NO_DILIGENCIA} («no se diligencia información») pertenece al reporte SIRECI y no es una clase.`;
        }
        return 'Escriba un número entero mayor que 0, sin puntos ni espacios. Ej.: 23.';
      default:
        if (errores['maxlength']) return `El nombre admite máximo ${this.nombreMax} caracteres. Acórtelo para continuar.`;
        return 'Escriba el nombre de la clase tal como aparece en el SIRECI.';
    }
  }

  protected guardar(): void {
    this.formulario.markAllAsTouched();
    this.intentos.update((n) => n + 1);
    if (this.formulario.invalid) {
      this.enfocarPrimerError();
      return;
    }

    const { ambito, codigoSireci, nombre } = this.formulario.getRawValue();
    const id = this.idNumerico();
    const solicitud =
      id === null
        ? this.servicio.crear({ ambito: ambito!, codigoSireci: codigoSireci!, nombre: nombre.trim() })
        : this.servicio.actualizar(id, { nombre: nombre.trim() });

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        const ambitoTexto = ETIQUETAS_AMBITO[guardada.ambito].toLowerCase();
        this.notificaciones.exito(
          id === null ? 'Clase creada' : 'Cambios guardados',
          id === null
            ? `Se creó la clase de ${ambitoTexto} ${guardada.etiqueta}.`
            : `Se actualizó la clase de ${ambitoTexto} ${guardada.etiqueta}.`,
        );
        void this.router.navigate(['/catalogos/clases-contrato']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudo guardar la clase', respuesta.mensaje);
        }
      },
    });
  }

  /**
   * Lleva el error del backend al campo: validación (`errores`), código repetido en el ámbito (409)
   * o código reservado 99999998 (400 al crear). Devuelve si lo asignó.
   */
  private asignarErrorDeCampo(error: ErrorRespuesta): boolean {
    let asignado = false;
    for (const campo of CAMPOS) {
      const mensaje = error.errores?.[campo];
      if (mensaje && this.formulario.controls[campo].enabled) {
        this.formulario.controls[campo].setErrors({ servidor: mensaje });
        asignado = true;
      }
    }
    if (!asignado && !this.esEdicion() && (error.codigoHttp === 409 || error.codigoHttp === 400)) {
      this.formulario.controls.codigoSireci.setErrors({ servidor: error.mensaje });
      asignado = true;
    }
    if (asignado) {
      this.intentos.update((n) => n + 1);
      this.enfocarPrimerError();
    }
    return asignado;
  }

  private enfocarPrimerError(): void {
    const { ambito, codigoSireci } = this.formulario.controls;
    if (ambito.enabled && ambito.invalid) {
      this.campoAmbito()?.nativeElement.focus();
    } else if (codigoSireci.enabled && codigoSireci.invalid) {
      this.campoCodigo()?.nativeElement.focus();
    } else {
      this.campoNombre()?.nativeElement.focus();
    }
  }

  private idNumerico(): number | null {
    const valor = Number(this.id());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }
}
