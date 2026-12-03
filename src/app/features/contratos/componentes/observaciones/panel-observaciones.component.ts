import { Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Offcanvas } from 'bootstrap';
import { catchError, combineLatest, filter, map, of, startWith, switchMap, tap } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { formatearFechaHora } from '@shared/utilidades/formato';
import { textoONulo, textoRecortado } from '@shared/utilidades/validadores';

import { Observacion, TEXTO_OBSERVACION_MAX } from '../../modelos/observacion';
import { ObservacionService } from '../../servicios/observacion.service';
import { ObservacionesContratoEstado } from './observaciones-contrato.estado';

type Carga = { lista: Observacion[] } | { error: ErrorRespuesta } | null;

/**
 * Panel lateral con las observaciones del contrato: historial (de un campo o de todos), agregar una
 * nueva y resolver las pendientes. Las observaciones no se editan ni se borran: si el problema
 * sigue, se agrega otra, y así queda el historial.
 */
@Component({
  selector: 'app-panel-observaciones',
  imports: [ReactiveFormsModule],
  templateUrl: './panel-observaciones.component.html',
  styleUrl: './panel-observaciones.component.scss',
})
export class PanelObservacionesComponent {
  protected readonly estado = inject(ObservacionesContratoEstado);
  private readonly servicio = inject(ObservacionService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly maximo = TEXTO_OBSERVACION_MAX;
  protected readonly formatearFechaHora = formatearFechaHora;

  /** Campo cuyo historial se muestra ('' = todos). */
  protected readonly filtroCampo = new FormControl('', { nonNullable: true });
  protected readonly nueva = new FormGroup({
    campo: new FormControl('', { nonNullable: true, validators: Validators.required }),
    texto: new FormControl('', {
      nonNullable: true,
      validators: textoRecortado({ obligatorio: true, max: TEXTO_OBSERVACION_MAX }),
    }),
  });
  protected readonly respuesta = new FormControl('', {
    nonNullable: true,
    validators: textoRecortado({ obligatorio: false, max: TEXTO_OBSERVACION_MAX }),
  });

  protected readonly carga = signal<Carga>(null);
  protected readonly recargas = signal(0);
  protected readonly enviando = signal(false);
  protected readonly intentoNueva = signal(false);
  protected readonly errorNueva = signal<string | null>(null);
  /** Observación que se está resolviendo (muestra el campo de respuesta). */
  protected readonly resolviendo = signal<number | null>(null);
  protected readonly errorResolver = signal<string | null>(null);

  protected readonly lista = computed(() => {
    const carga = this.carga();
    return carga && 'lista' in carga ? carga.lista : [];
  });
  protected readonly errorCarga = computed(() => {
    const carga = this.carga();
    return carga && 'error' in carga ? carga.error : null;
  });
  protected readonly pendientes = computed(() => this.lista().filter((o) => !o.resuelta).length);

  private readonly elemento = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly campoTexto = viewChild<ElementRef<HTMLTextAreaElement>>('campoTexto');
  private offcanvas?: Offcanvas;
  /** Botón que abrió el panel, para devolverle el foco al cerrarlo. */
  private disparador: HTMLElement | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const elemento = this.elemento().nativeElement;
      this.offcanvas = new Offcanvas(elemento);
      const alCerrar = () => {
        this.estado.cerrar();
        this.resolviendo.set(null);
        if (this.disparador?.isConnected) {
          this.disparador.focus();
        }
        this.disparador = null;
      };
      const alMostrar = () => this.campoTexto()?.nativeElement.focus();
      // Bootstrap falla si el panel se descarta mientras se abre o se cierra (anima la transición).
      let enTransicion = false;
      const empieza = () => (enTransicion = true);
      const termina = () => (enTransicion = false);
      elemento.addEventListener('show.bs.offcanvas', empieza);
      elemento.addEventListener('hide.bs.offcanvas', empieza);
      elemento.addEventListener('shown.bs.offcanvas', termina);
      elemento.addEventListener('hidden.bs.offcanvas', termina);
      elemento.addEventListener('hidden.bs.offcanvas', alCerrar);
      elemento.addEventListener('shown.bs.offcanvas', alMostrar);
      destroyRef.onDestroy(() => {
        elemento.removeEventListener('hidden.bs.offcanvas', alCerrar);
        elemento.removeEventListener('shown.bs.offcanvas', alMostrar);
        if (enTransicion) {
          const descartar = () => this.offcanvas?.dispose();
          elemento.addEventListener('shown.bs.offcanvas', descartar, { once: true });
          elemento.addEventListener('hidden.bs.offcanvas', descartar, { once: true });
        } else {
          this.offcanvas?.dispose();
        }
      });
    });

    // Abrir desde un campo: filtra por ese campo y lo propone para la observación nueva.
    effect(() => {
      const panel = this.estado.panel();
      if (!panel.abierto) {
        return;
      }
      this.disparador = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      this.filtroCampo.setValue(panel.campo ?? '');
      this.nueva.reset({ campo: panel.campo ?? '', texto: '' });
      this.intentoNueva.set(false);
      this.errorNueva.set(null);
      this.offcanvas?.show();
    });

    // El historial se pide al abrir y cada vez que cambia el filtro o se agrega/resuelve una.
    combineLatest([
      toObservable(this.estado.panel),
      this.filtroCampo.valueChanges.pipe(startWith(this.filtroCampo.value)),
      toObservable(this.recargas),
    ])
      .pipe(
        filter(([panel]) => panel.abierto && this.estado.contratoId() !== null),
        map(([, campo]) => campo),
        tap(() => this.carga.set(null)),
        switchMap((campo) =>
          this.servicio.listar(this.estado.contratoId()!, campo || null).pipe(
            map((lista): Carga => ({ lista })),
            catchError((error: unknown) => of<Carga>({ error: aErrorRespuesta(error) })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((carga) => this.carga.set(carga));

    // Al filtrar por un campo, la observación nueva es de ese campo.
    this.filtroCampo.valueChanges.pipe(takeUntilDestroyed()).subscribe((campo) => {
      if (campo) {
        this.nueva.controls.campo.setValue(campo);
      }
    });
  }

  protected cerrar(): void {
    this.offcanvas?.hide();
  }

  protected errorCampoNueva(control: 'campo' | 'texto'): string | null {
    const c = this.nueva.controls[control];
    if (!c.errors || !(this.intentoNueva() || c.touched)) {
      return null;
    }
    if (control === 'campo') {
      return 'Elija el campo al que se refiere la observación.';
    }
    if (c.errors['required']) {
      return 'Escriba la observación.';
    }
    return `La observación admite máximo ${TEXTO_OBSERVACION_MAX} caracteres.`;
  }

  protected agregar(): void {
    this.intentoNueva.set(true);
    this.errorNueva.set(null);
    const contratoId = this.estado.contratoId();
    if (this.nueva.invalid || contratoId === null || this.enviando()) {
      return;
    }
    const { campo, texto } = this.nueva.getRawValue();
    this.enviando.set(true);
    this.servicio.agregar(contratoId, { campo, texto: texto.trim() }).subscribe({
      next: () => {
        this.enviando.set(false);
        this.intentoNueva.set(false);
        this.nueva.reset({ campo: this.filtroCampo.value || campo, texto: '' });
        this.notificaciones.exito('Observación agregada', `Quedó pendiente en «${this.estado.etiqueta(campo)}».`);
        this.recargas.update((n) => n + 1);
        this.estado.recargarConteo();
      },
      error: (error: unknown) => {
        this.enviando.set(false);
        this.errorNueva.set(aErrorRespuesta(error).mensaje);
      },
    });
  }

  protected empezarAResolver(observacion: Observacion): void {
    this.resolviendo.set(observacion.id);
    this.errorResolver.set(null);
    this.respuesta.reset('');
  }

  protected resolver(observacion: Observacion): void {
    const contratoId = this.estado.contratoId();
    if (this.respuesta.invalid || contratoId === null || this.enviando()) {
      this.respuesta.markAsTouched();
      return;
    }
    this.enviando.set(true);
    this.servicio.resolver(contratoId, observacion.id, textoONulo(this.respuesta.value)).subscribe({
      next: (resuelta) => {
        this.enviando.set(false);
        this.resolviendo.set(null);
        this.carga.update((carga) =>
          carga && 'lista' in carga
            ? { lista: carga.lista.map((o) => (o.id === resuelta.id ? resuelta : o)) }
            : carga,
        );
        this.notificaciones.exito('Observación resuelta', `«${observacion.campoEtiqueta}» quedó sin esa observación pendiente.`);
        this.estado.recargarConteo();
      },
      error: (error: unknown) => {
        this.enviando.set(false);
        this.errorResolver.set(aErrorRespuesta(error).mensaje);
      },
    });
  }

  protected reintentar(): void {
    this.recargas.update((n) => n + 1);
  }
}
