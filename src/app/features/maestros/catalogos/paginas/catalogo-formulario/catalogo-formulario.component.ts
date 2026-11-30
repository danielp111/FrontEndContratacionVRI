import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

import {
  CODIGO_CATALOGO_MAX,
  Catalogo,
  DESCRIPCION_CATALOGO_MAX,
  NOMBRE_CATALOGO_MAX,
  PATRON_CODIGO_CATALOGO,
  esCatalogoDelSistema,
} from '../../modelos/catalogo';
import { textoONulo, textoRecortado } from '@shared/utilidades/validadores';
import { CatalogoService } from '../../servicios/catalogo.service';

type Campo = 'codigo' | 'nombre' | 'descripcion';
const CAMPOS: readonly Campo[] = ['codigo', 'nombre', 'descripcion'];

/**
 * Crear (`/catalogos/listas/nuevo`) o editar (`/catalogos/listas/:codigo/editar`) una lista.
 * Formulario reactivo: el código solo se escribe al crear (el programa lo usa y no cambia); los
 * errores del servidor se guardan en el control como `{ servidor: mensaje }`.
 */
@Component({
  selector: 'app-catalogo-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './catalogo-formulario.component.html',
  styleUrl: './catalogo-formulario.component.scss',
})
export class CatalogoFormularioComponent implements OnInit {
  /** Parámetro `:codigo` de la ruta; no viene al crear. */
  readonly codigo = input<string>();

  private readonly servicio = inject(CatalogoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);

  protected readonly codigoMax = CODIGO_CATALOGO_MAX;
  protected readonly nombreMax = NOMBRE_CATALOGO_MAX;
  protected readonly descripcionMax = DESCRIPCION_CATALOGO_MAX;

  protected readonly formulario = new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: CODIGO_CATALOGO_MAX, patron: PATRON_CODIGO_CATALOGO })],
    }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: NOMBRE_CATALOGO_MAX })],
    }),
    descripcion: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: DESCRIPCION_CATALOGO_MAX })],
    }),
  });

  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly esEdicion = computed(() => this.codigo() !== undefined);
  protected readonly catalogo = signal<Catalogo | null>(null);
  protected readonly delSistema = computed(() => esCatalogoDelSistema(this.catalogo()?.codigo ?? ''));
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  /** Se incrementa al enviar para que la plantilla vuelva a leer los errores de los controles. */
  private readonly intentos = signal(0);

  /** A dónde vuelve Cancelar: a las opciones de la lista al editar; al listado al crear. */
  protected readonly rutaVolver = computed(() =>
    this.esEdicion() ? ['/catalogos/listas', this.codigo()!] : ['/catalogos/listas'],
  );

  private readonly campoCodigo = viewChild<ElementRef<HTMLInputElement>>('campoCodigo');
  private readonly campoNombre = viewChild<ElementRef<HTMLInputElement>>('campoNombre');
  private readonly campoDescripcion = viewChild<ElementRef<HTMLTextAreaElement>>('campoDescripcion');

  ngOnInit(): void {
    if (this.esEdicion()) {
      this.formulario.controls.codigo.disable();
      this.cargarCatalogo();
    }
  }

  protected cargarCatalogo(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.consultar(this.codigo()!).subscribe({
      next: (catalogo) => {
        this.catalogo.set(catalogo);
        this.formulario.setValue({
          codigo: catalogo.codigo,
          nombre: catalogo.nombre,
          descripcion: catalogo.descripcion ?? '',
        });
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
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
      case 'codigo':
        if (errores['required']) return 'Escriba el código de la lista.';
        if (errores['maxlength']) return `El código admite máximo ${this.codigoMax} caracteres.`;
        return 'Empiece con una letra y use solo letras, números y guion bajo, sin espacios. Ej.: TIPO_GARANTIA.';
      case 'nombre':
        if (errores['maxlength']) return `El nombre admite máximo ${this.nombreMax} caracteres. Acórtelo para continuar.`;
        return 'Escriba el nombre de la lista.';
      default:
        return `La descripción admite máximo ${this.descripcionMax} caracteres. Acórtela para continuar.`;
    }
  }

  protected guardar(): void {
    this.formulario.markAllAsTouched();
    this.intentos.update((n) => n + 1);
    if (this.formulario.invalid) {
      this.enfocarPrimerError();
      return;
    }

    const valores = this.formulario.getRawValue();
    const nombre = valores.nombre.trim();
    const descripcion = textoONulo(valores.descripcion);
    const codigoActual = this.codigo();
    const solicitud =
      codigoActual === undefined
        ? this.servicio.crear({ codigo: valores.codigo.trim().toUpperCase(), nombre, descripcion })
        : this.servicio.actualizar(codigoActual, { nombre, descripcion });

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        if (codigoActual === undefined) {
          this.notificaciones.exito('Lista creada', `Se creó la lista ${guardado.nombre}. Ahora agregue sus opciones.`);
        } else {
          this.notificaciones.exito('Cambios guardados', `Se actualizó la lista ${guardado.nombre}.`);
        }
        void this.router.navigate(['/catalogos/listas', guardado.codigo]);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudo guardar la lista', respuesta.mensaje);
        }
      },
    });
  }

  /** Lleva el error del backend al campo: validación (`errores`) o código repetido (409). */
  private asignarErrorDeCampo(error: ErrorRespuesta): boolean {
    let asignado = false;
    for (const campo of CAMPOS) {
      const mensaje = error.errores?.[campo];
      if (mensaje && this.formulario.controls[campo].enabled) {
        this.formulario.controls[campo].setErrors({ servidor: mensaje });
        asignado = true;
      }
    }
    if (!asignado && error.codigoHttp === 409 && !this.esEdicion()) {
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
    } else {
      this.campoDescripcion()?.nativeElement.focus();
    }
  }
}
