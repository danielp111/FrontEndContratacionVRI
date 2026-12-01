import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, forkJoin, map, of, switchMap } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { textoRecortado } from '@shared/utilidades/validadores';

import {
  Consecutivo,
  NOMBRE_TIPO_MAX,
  SerieDocumental,
  TipoContrato,
  compararCodigosSerie,
} from '../../modelos/tipo-contrato';
import { TipoContratoService } from '../../servicios/tipo-contrato.service';

type Campo = 'nombre' | 'serieId';
const CAMPOS: readonly Campo[] = ['nombre', 'serieId'];

/** Opción del selector de serie: el código y los tipos que ya la usan. */
interface OpcionSerie {
  id: number;
  etiqueta: string;
}

/**
 * Crear (`/catalogos/tipos-contrato/nuevo`) o editar (`…/:id/editar`) un tipo de contrato.
 * Si el tipo ya tiene contratos, el nombre y la serie quedan fijos (`nombreYSerieEditables`).
 * Al elegir la serie se muestra con qué tipos comparte numeración y el siguiente número del año.
 */
@Component({
  selector: 'app-tipo-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './tipo-formulario.component.html',
  styleUrl: './tipo-formulario.component.scss',
})
export class TipoFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(TipoContratoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);

  protected readonly nombreMax = NOMBRE_TIPO_MAX;
  protected readonly anio = new Date().getFullYear();

  protected readonly formulario = new FormGroup({
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: NOMBRE_TIPO_MAX })],
    }),
    serieId: new FormControl<number | null>(null, {
      validators: [(c: AbstractControl) => (c.value ? null : { required: true })],
    }),
  });

  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly tipo = signal<TipoContrato | null>(null);
  private readonly series = signal<SerieDocumental[]>([]);
  private readonly tipos = signal<TipoContrato[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  private readonly intentos = signal(0);

  /** Series activas en orden TRD, más la actual del tipo si quedó inactiva (se conserva). */
  protected readonly opcionesSerie = computed<OpcionSerie[]>(() => {
    const actual = this.tipo()?.serieId;
    return this.series()
      .filter((s) => s.activo || s.id === actual)
      .sort((a, b) => compararCodigosSerie(a.codigo, b.codigo))
      .map((s) => {
        const usan = this.tipos()
          .filter((t) => t.serieId === s.id)
          .map((t) => t.nombre);
        const detalle = [s.esConvenio ? 'convenio' : null, s.activo ? null : 'inactiva'].filter(Boolean).join(', ');
        return {
          id: s.id,
          etiqueta: `${s.codigo}${usan.length ? ' — ' + usan.join(', ') : ''}${detalle ? ` (${detalle})` : ''}`,
        };
      });
  });

  /** Otros tipos que usan la serie elegida: comparten la numeración. */
  protected readonly compartenSerie = computed(() => {
    const serieId = this.valores().serieId;
    const propio = this.tipo()?.id;
    return this.tipos()
      .filter((t) => t.serieId === serieId && t.id !== propio)
      .map((t) => t.nombre);
  });

  /** Consecutivo del año actual para la serie elegida (null mientras carga o si falla). */
  protected readonly consecutivo = toSignal(
    this.formulario.controls.serieId.valueChanges.pipe(
      distinctUntilChanged(),
      switchMap((serieId) =>
        serieId
          ? this.servicio.consultarConsecutivo(serieId, this.anio).pipe(catchError(() => of(null)))
          : of(null),
      ),
      takeUntilDestroyed(),
    ),
    { initialValue: null as Consecutivo | null },
  );

  private readonly campoNombre = viewChild<ElementRef<HTMLInputElement>>('campoNombre');
  private readonly campoSerie = viewChild<ElementRef<HTMLSelectElement>>('campoSerie');

  ngOnInit(): void {
    const id = this.idNumerico();
    if (this.esEdicion() && id === null) {
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a un tipo de contrato. Vuelva al listado y elíjalo de nuevo.',
      });
      this.cargando.set(false);
      return;
    }
    this.cargar(id);
  }

  protected cargar(id = this.idNumerico()): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({
      series: this.servicio.listarSeries(),
      tipos: this.servicio.listarTipos(),
      tipo: id === null ? of(null) : this.servicio.consultarTipo(id),
    }).subscribe({
      next: ({ series, tipos, tipo }) => {
        this.series.set(series);
        this.tipos.set(tipos);
        this.tipo.set(tipo);
        if (tipo) {
          this.formulario.setValue({ nombre: tipo.nombre, serieId: tipo.serieId });
          if (!tipo.nombreYSerieEditables) {
            this.formulario.disable();
          }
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
    if (campo === 'serieId') {
      return 'Elija la serie documental del tipo.';
    }
    if (errores['maxlength']) {
      return `El nombre admite máximo ${this.nombreMax} caracteres. Acórtelo para continuar.`;
    }
    return 'Escriba el nombre del tipo de contrato.';
  }

  protected guardar(): void {
    if (this.formulario.disabled) {
      return;
    }
    this.formulario.markAllAsTouched();
    this.intentos.update((n) => n + 1);
    if (this.formulario.invalid) {
      this.enfocarPrimerError();
      return;
    }

    const { nombre, serieId } = this.formulario.getRawValue();
    const peticion = { nombre: nombre.trim(), serieId: serieId! };
    const id = this.idNumerico();
    const solicitud = id === null ? this.servicio.crearTipo(peticion) : this.servicio.actualizarTipo(id, peticion);

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          id === null ? 'Tipo de contrato creado' : 'Cambios guardados',
          id === null
            ? `Se creó el tipo ${guardado.nombre} en la serie ${guardado.serieCodigo}.`
            : `Se actualizó el tipo ${guardado.nombre} (serie ${guardado.serieCodigo}).`,
        );
        void this.router.navigate(['/catalogos/tipos-contrato']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudo guardar el tipo de contrato', respuesta.mensaje);
        }
      },
    });
  }

  /**
   * Lleva el error del backend al campo: validación (`errores`), nombre repetido (409) o serie
   * inexistente o inactiva (400 que habla de la serie). Otros 400 van como notificación.
   */
  private asignarErrorDeCampo(error: ErrorRespuesta): boolean {
    let asignado = false;
    for (const campo of CAMPOS) {
      const mensaje = error.errores?.[campo];
      if (mensaje) {
        this.formulario.controls[campo].setErrors({ servidor: mensaje });
        asignado = true;
      }
    }
    if (!asignado && error.codigoHttp === 409) {
      this.formulario.controls.nombre.setErrors({ servidor: error.mensaje });
      asignado = true;
    }
    if (!asignado && error.codigoHttp === 400 && /serie documental/i.test(error.mensaje)) {
      this.formulario.controls.serieId.setErrors({ servidor: error.mensaje });
      asignado = true;
    }
    if (asignado) {
      this.intentos.update((n) => n + 1);
      this.enfocarPrimerError();
    }
    return asignado;
  }

  private enfocarPrimerError(): void {
    if (this.formulario.controls.nombre.invalid) {
      this.campoNombre()?.nativeElement.focus();
    } else {
      this.campoSerie()?.nativeElement.focus();
    }
  }

  private idNumerico(): number | null {
    const valor = Number(this.id());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }
}
