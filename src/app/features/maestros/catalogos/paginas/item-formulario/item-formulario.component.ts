import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, map, of } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

import {
  CODIGO_ITEM_MAX,
  CODIGO_SIRECI_MAX,
  Catalogo,
  CatalogoItem,
  NOMBRE_ITEM_MAX,
  PATRON_CODIGO_ITEM,
  PATRON_CODIGO_SIRECI,
  etiquetaItem,
} from '../../modelos/catalogo';
import { textoONulo, textoRecortado } from '@shared/utilidades/validadores';
import { CatalogoService } from '../../servicios/catalogo.service';

type Campo = 'codigo' | 'codigoSireci' | 'nombre' | 'orden';
const CAMPOS: readonly Campo[] = ['codigo', 'codigoSireci', 'nombre', 'orden'];

/** Orden: entero de 0 en adelante, o vacío (al crear queda en 0; al editar conserva el actual). */
function ordenValido(control: AbstractControl<number | null>): ValidationErrors | null {
  const valor = control.value;
  if (valor === null || valor === undefined) {
    return null;
  }
  return Number.isInteger(valor) && valor >= 0 ? null : { orden: true };
}

/**
 * Crear (`/catalogos/listas/:codigo/items/nuevo`) o editar (`…/items/:id/editar`) una opción de
 * una lista. El código de la opción solo se escribe al crear: el programa lo usa y no cambia.
 */
@Component({
  selector: 'app-item-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './item-formulario.component.html',
  styleUrl: './item-formulario.component.scss',
})
export class ItemFormularioComponent implements OnInit {
  /** Parámetro `:codigo` de la ruta (la lista). */
  readonly codigo = input.required<string>();
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(CatalogoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);

  protected readonly codigoMax = CODIGO_ITEM_MAX;
  protected readonly sireciMax = CODIGO_SIRECI_MAX;
  protected readonly nombreMax = NOMBRE_ITEM_MAX;

  protected readonly formulario = new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: CODIGO_ITEM_MAX, patron: PATRON_CODIGO_ITEM })],
    }),
    codigoSireci: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: CODIGO_SIRECI_MAX, patron: PATRON_CODIGO_SIRECI })],
    }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: NOMBRE_ITEM_MAX })],
    }),
    orden: new FormControl<number | null>(null, { validators: [ordenValido] }),
  });

  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  /** "3 CÉDULA DE CIUDADANÍA", como se verá en los selectores. */
  protected readonly vistaPrevia = computed(() => {
    const { codigoSireci, nombre } = this.valores();
    const limpio = nombre.trim();
    return limpio ? etiquetaItem(textoONulo(codigoSireci)?.toUpperCase() ?? null, limpio) : null;
  });

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly catalogo = signal<Catalogo | null>(null);
  protected readonly item = signal<CatalogoItem | null>(null);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  private readonly intentos = signal(0);

  protected readonly rutaLista = computed(() => ['/catalogos/listas', this.codigo()]);

  private readonly campoCodigo = viewChild<ElementRef<HTMLInputElement>>('campoCodigo');
  private readonly campoSireci = viewChild<ElementRef<HTMLInputElement>>('campoSireci');
  private readonly campoNombre = viewChild<ElementRef<HTMLInputElement>>('campoNombre');
  private readonly campoOrden = viewChild<ElementRef<HTMLInputElement>>('campoOrden');

  ngOnInit(): void {
    if (this.esEdicion()) {
      this.formulario.controls.codigo.disable();
    }
    this.cargar();
  }

  protected cargar(): void {
    const id = this.idNumerico();
    if (this.esEdicion() && id === null) {
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a una opción. Vuelva a la lista y elíjala de nuevo.',
      });
      this.cargando.set(false);
      return;
    }
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({
      catalogo: this.servicio.consultar(this.codigo()),
      item: id === null ? of(null) : this.servicio.consultarItem(this.codigo(), id),
    }).subscribe({
      next: ({ catalogo, item }) => {
        this.catalogo.set(catalogo);
        this.item.set(item);
        if (item) {
          this.formulario.setValue({
            codigo: item.codigo,
            codigoSireci: item.codigoSireci ?? '',
            nombre: item.nombre,
            orden: item.orden,
          });
        }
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
        if (errores['required']) return 'Escriba el código de la opción.';
        if (errores['maxlength']) return `El código admite máximo ${this.codigoMax} caracteres.`;
        return 'Use solo letras, números y guion bajo, sin espacios. Ej.: CC o PAGO_ANTICIPADO.';
      case 'codigoSireci':
        if (errores['maxlength']) return `El código SIRECI admite máximo ${this.sireciMax} caracteres.`;
        return 'Use solo números, letras, puntos y guiones, sin espacios. Ej.: 3.';
      case 'nombre':
        if (errores['maxlength']) return `El nombre admite máximo ${this.nombreMax} caracteres. Acórtelo para continuar.`;
        return 'Escriba el nombre de la opción.';
      default:
        return 'Escriba un número entero de 0 en adelante, o déjelo vacío.';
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
    const comunes = {
      codigoSireci: textoONulo(valores.codigoSireci)?.toUpperCase() ?? null,
      nombre: valores.nombre.trim(),
      orden: valores.orden,
    };
    const id = this.idNumerico();
    const solicitud =
      id === null
        ? this.servicio.crearItem(this.codigo(), { codigo: valores.codigo.trim().toUpperCase(), ...comunes })
        : this.servicio.actualizarItem(this.codigo(), id, comunes);

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          id === null ? 'Opción creada' : 'Cambios guardados',
          id === null
            ? `Se agregó ${guardado.etiqueta} a la lista ${this.catalogo()?.nombre ?? guardado.catalogo}.`
            : `Se actualizó la opción ${guardado.etiqueta}.`,
        );
        void this.router.navigate(this.rutaLista());
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudo guardar la opción', respuesta.mensaje);
        }
      },
    });
  }

  /**
   * Lleva el error del backend al campo: validación (`errores`) o duplicado (409). El backend
   * responde 409 por código repetido ("Ya existe el código…") o por nombre repetido ("Ya existe el ítem…").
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
    if (!asignado && error.codigoHttp === 409) {
      const porCodigo = !this.esEdicion() && /c[oó]digo/i.test(error.mensaje);
      this.formulario.controls[porCodigo ? 'codigo' : 'nombre'].setErrors({ servidor: error.mensaje });
      asignado = true;
    }
    if (asignado) {
      this.intentos.update((n) => n + 1);
      this.enfocarPrimerError();
    }
    return asignado;
  }

  private enfocarPrimerError(): void {
    const campo = CAMPOS.find((c) => this.formulario.controls[c].enabled && this.formulario.controls[c].invalid);
    const elementos = {
      codigo: this.campoCodigo,
      codigoSireci: this.campoSireci,
      nombre: this.campoNombre,
      orden: this.campoOrden,
    };
    if (campo) {
      elementos[campo]()?.nativeElement.focus();
    }
  }

  private idNumerico(): number | null {
    const valor = Number(this.id());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }
}
