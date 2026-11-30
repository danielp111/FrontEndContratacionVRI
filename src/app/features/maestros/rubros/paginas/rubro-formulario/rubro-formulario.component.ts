import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

import {
  CODIGO_RUBRO_MAX,
  NOMBRE_RUBRO_MAX,
  PATRON_CODIGO_RUBRO,
  Rubro,
  RubroPeticion,
} from '../../modelos/rubro';
import { RubroService } from '../../servicios/rubro.service';

type Campo = 'codigo' | 'nombre';

/**
 * Valida el código ya recortado, como lo hace el backend: los espacios de los extremos (frecuentes
 * al pegar desde el sistema financiero) no son un error; los del medio sí.
 */
function codigoRubroValido(control: AbstractControl<string>): ValidationErrors | null {
  const codigo = (control.value ?? '').trim();
  if (codigo === '') {
    return { required: true };
  }
  if (codigo.length > CODIGO_RUBRO_MAX) {
    return { maxlength: { requiredLength: CODIGO_RUBRO_MAX, actualLength: codigo.length } };
  }
  return PATRON_CODIGO_RUBRO.test(codigo) ? null : { pattern: true };
}

/**
 * Crear (`/catalogos/rubros/nuevo`) o editar (`/catalogos/rubros/:id/editar`) un rubro.
 * Formulario reactivo: las reglas del backend se repiten como validadores para avisar antes de
 * enviar, y los errores del servidor se guardan en el control como `{ servidor: mensaje }`.
 */
@Component({
  selector: 'app-rubro-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './rubro-formulario.component.html',
  styleUrl: './rubro-formulario.component.scss',
})
export class RubroFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(RubroService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);

  protected readonly codigoMax = CODIGO_RUBRO_MAX;
  protected readonly nombreMax = NOMBRE_RUBRO_MAX;

  protected readonly formulario = new FormGroup({
    codigo: new FormControl('', { nonNullable: true, validators: [codigoRubroValido] }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(NOMBRE_RUBRO_MAX)],
    }),
  });

  /** Valores del formulario como señal, para el contador y la vista previa de la etiqueta. */
  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly vistaPrevia = computed(() => {
    const { codigo, nombre } = this.valores();
    return codigo.trim() && nombre.trim() ? `${codigo.trim()} - ${nombre.trim()}` : null;
  });

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly rubro = signal<Rubro | null>(null);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  /** Se incrementa al enviar para que la plantilla vuelva a leer los errores de los controles. */
  private readonly intentos = signal(0);

  private readonly campoCodigo = viewChild<ElementRef<HTMLInputElement>>('campoCodigo');
  private readonly campoNombre = viewChild<ElementRef<HTMLTextAreaElement>>('campoNombre');

  ngOnInit(): void {
    const id = this.idNumerico();
    if (id !== null) {
      this.cargarRubro(id);
    } else if (this.esEdicion()) {
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a un rubro. Vuelva al listado y elíjalo de nuevo.',
      });
    }
  }

  protected cargarRubro(id: number): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.consultar(id).subscribe({
      next: (rubro) => {
        this.rubro.set(rubro);
        this.formulario.setValue({ codigo: rubro.codigo, nombre: rubro.nombre });
        // Con contratos, el código queda fijo; getRawValue() lo sigue enviando sin cambios.
        if (!rubro.codigoEditable) {
          this.formulario.controls.codigo.disable();
        }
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
      this.cargarRubro(id);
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
    if (campo === 'codigo') {
      if (errores['required']) return 'Escriba el código del rubro.';
      if (errores['maxlength']) return `El código admite máximo ${this.codigoMax} caracteres.`;
      if (errores['pattern']) {
        return 'Use solo números y letras, separados por punto o guion y sin espacios. Ej.: 1052002 o 2.1.3-01.';
      }
    } else {
      if (errores['maxlength']) return `El nombre admite máximo ${this.nombreMax} caracteres. Acórtelo para continuar.`;
      return 'Escriba el nombre del rubro.';
    }
    return null;
  }

  protected guardar(): void {
    this.formulario.markAllAsTouched();
    this.intentos.update((n) => n + 1);
    if (this.formulario.invalid) {
      this.enfocarPrimerError();
      return;
    }

    const valores = this.formulario.getRawValue();
    const peticion: RubroPeticion = { codigo: valores.codigo.trim(), nombre: valores.nombre.trim() };
    const id = this.idNumerico();
    const solicitud = id === null ? this.servicio.crear(peticion) : this.servicio.actualizar(id, peticion);

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          id === null ? 'Rubro creado' : 'Cambios guardados',
          id === null ? `Se creó el rubro ${guardado.etiqueta}.` : `Se actualizó el rubro ${guardado.etiqueta}.`,
        );
        void this.router.navigate(['/catalogos/rubros']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta, peticion)) {
          this.notificaciones.error('No se pudo guardar el rubro', respuesta.mensaje);
        }
      },
    });
  }

  /**
   * Lleva el error del backend al campo que corresponde: validación (`errores`), código repetido (409)
   * o código que ya no se puede cambiar porque el rubro tiene contratos (400). Devuelve si lo asignó.
   */
  private asignarErrorDeCampo(error: ErrorRespuesta, peticion: RubroPeticion): boolean {
    let asignado = false;
    for (const campo of ['codigo', 'nombre'] as const) {
      const mensaje = error.errores?.[campo];
      if (mensaje) {
        this.formulario.controls[campo].setErrors({ servidor: mensaje });
        asignado = true;
      }
    }
    const codigoCambio = this.rubro() !== null && this.rubro()!.codigo !== peticion.codigo;
    if (!asignado && (error.codigoHttp === 409 || (error.codigoHttp === 400 && codigoCambio))) {
      this.formulario.controls.codigo.setErrors({ servidor: error.mensaje });
      asignado = true;
    }
    if (asignado) {
      this.intentos.update((n) => n + 1);
      this.enfocarPrimerError();
    }
    return asignado;
  }

  private enfocarPrimerError(): void {
    const { codigo, nombre } = this.formulario.controls;
    if (codigo.enabled && codigo.invalid) {
      this.campoCodigo()?.nativeElement.focus();
    } else if (nombre.invalid) {
      this.campoNombre()?.nativeElement.focus();
    }
  }

  private idNumerico(): number | null {
    const valor = Number(this.id());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }
}
