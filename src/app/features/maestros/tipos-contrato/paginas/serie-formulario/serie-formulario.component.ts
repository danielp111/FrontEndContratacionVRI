import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, filter, forkJoin, map, of, startWith, switchMap } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { textoRecortado } from '@shared/utilidades/validadores';

import {
  CODIGO_SERIE_MAX,
  Consecutivo,
  PATRON_CODIGO_SERIE,
  SerieDocumental,
  aniosRecientes,
  esCodigoDeConvenio,
} from '../../modelos/tipo-contrato';
import { TipoContratoService } from '../../servicios/tipo-contrato.service';

/** Resultado de consultar el consecutivo: el dato, o el error para mostrarlo. */
type ResultadoConsecutivo = { consecutivo: Consecutivo } | { error: string } | null;

/**
 * Crear (`/catalogos/series-documentales/nueva`) o editar (`…/:id/editar`) una serie.
 * Solo se escribe el código TRD; "serie de convenio" lo calcula el sistema. Si la serie ya emitió
 * números, el código queda fijo. Al editar se ven los tipos que la usan y su consecutivo por año.
 */
@Component({
  selector: 'app-serie-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './serie-formulario.component.html',
  styleUrl: './serie-formulario.component.scss',
})
export class SerieFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(TipoContratoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);

  protected readonly codigoMax = CODIGO_SERIE_MAX;
  protected readonly anios = aniosRecientes();

  protected readonly formulario = new FormGroup({
    codigo: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: CODIGO_SERIE_MAX, patron: PATRON_CODIGO_SERIE })],
    }),
  });
  /** Año del consecutivo que se consulta (no se envía al guardar). */
  protected readonly anioConsulta = new FormControl(this.anios[0], { nonNullable: true });

  private readonly codigo = toSignal(this.formulario.controls.codigo.valueChanges, { initialValue: '' });
  /** Campo calculado: las series 6.1-18.x son de convenio. */
  protected readonly esConvenio = computed(() => esCodigoDeConvenio(this.codigo() ?? ''));

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly serie = signal<SerieDocumental | null>(null);
  protected readonly tiposQueLaUsan = signal<string[]>([]);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  private readonly intentos = signal(0);

  /** Consecutivo de la serie en el año elegido (solo al editar). */
  protected readonly consecutivo = toSignal(
    combineLatest([
      toObservable(this.serie).pipe(filter((s): s is SerieDocumental => s !== null)),
      this.anioConsulta.valueChanges.pipe(startWith(this.anioConsulta.value)),
    ]).pipe(
      switchMap(([serie, anio]) =>
        this.servicio.consultarConsecutivo(serie.id, Number(anio)).pipe(
          map((consecutivo): ResultadoConsecutivo => ({ consecutivo })),
          catchError((error: unknown) => of<ResultadoConsecutivo>({ error: aErrorRespuesta(error).mensaje })),
        ),
      ),
      takeUntilDestroyed(),
    ),
    { initialValue: null as ResultadoConsecutivo },
  );

  private readonly campoCodigo = viewChild<ElementRef<HTMLInputElement>>('campoCodigo');

  ngOnInit(): void {
    if (!this.esEdicion()) {
      return;
    }
    const id = this.idNumerico();
    if (id === null) {
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a una serie documental. Vuelva al listado y elíjala de nuevo.',
      });
    } else {
      this.cargarSerie(id);
    }
  }

  protected cargarSerie(id: number): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({ serie: this.servicio.consultarSerie(id), tipos: this.servicio.listarTipos() }).subscribe({
      next: ({ serie, tipos }) => {
        this.formulario.setValue({ codigo: serie.codigo });
        if (!serie.codigoEditable) {
          this.formulario.controls.codigo.disable();
        }
        this.tiposQueLaUsan.set(tipos.filter((t) => t.serieId === serie.id).map((t) => t.nombre));
        this.serie.set(serie);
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
      this.cargarSerie(id);
    }
  }

  protected mensajeError(): string | null {
    this.intentos();
    const control = this.formulario.controls.codigo;
    if (control.disabled || control.valid || !control.touched) {
      return null;
    }
    const errores = control.errors ?? {};
    if (errores['servidor']) return errores['servidor'] as string;
    if (errores['required']) return 'Escriba el código de la serie.';
    if (errores['maxlength']) return `El código admite máximo ${this.codigoMax} caracteres.`;
    return 'Use el formato de la TRD: números separados por puntos y un guion, sin espacios. Ej.: 6.1-17.13.';
  }

  protected guardar(): void {
    if (this.formulario.disabled) {
      return;
    }
    this.formulario.markAllAsTouched();
    this.intentos.update((n) => n + 1);
    if (this.formulario.invalid) {
      this.campoCodigo()?.nativeElement.focus();
      return;
    }

    const peticion = { codigo: this.formulario.getRawValue().codigo.trim() };
    const id = this.idNumerico();
    const solicitud = id === null ? this.servicio.crearSerie(peticion) : this.servicio.actualizarSerie(id, peticion);

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          id === null ? 'Serie creada' : 'Cambios guardados',
          id === null
            ? `Se creó la serie ${guardada.codigo}. Ahora puede asignarla a un tipo de contrato.`
            : `Se actualizó la serie ${guardada.codigo}.`,
        );
        void this.router.navigate(['/catalogos/series-documentales']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        const mensaje =
          respuesta.errores?.['codigo'] ??
          (respuesta.codigoHttp === 409 || respuesta.codigoHttp === 400 ? respuesta.mensaje : null);
        if (mensaje) {
          // Código repetido (409) o fijo porque la serie ya emitió números (400).
          this.formulario.controls.codigo.setErrors({ servidor: mensaje });
          this.intentos.update((n) => n + 1);
          this.campoCodigo()?.nativeElement.focus();
        } else {
          this.notificaciones.error('No se pudo guardar la serie', respuesta.mensaje);
        }
      },
    });
  }

  private idNumerico(): number | null {
    const valor = Number(this.id());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }

  /** Para la plantilla: estrecha el resultado del consecutivo. */
  protected datoConsecutivo(r: ResultadoConsecutivo): Consecutivo | null {
    return r && 'consecutivo' in r ? r.consecutivo : null;
  }

  protected errorConsecutivo(r: ResultadoConsecutivo): string | null {
    return r && 'error' in r ? r.error : null;
  }

  protected campo(): AbstractControl {
    return this.formulario.controls.codigo;
  }
}
