import { Component, Injector, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, forkJoin, map, of, startWith, switchMap } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { Abogado, nombreCompleto } from '@features/abogados/modelos/abogado';
import { AbogadoService } from '@features/abogados/servicios/abogado.service';
import { TipoContrato } from '@features/maestros/tipos-contrato/modelos/tipo-contrato';
import { TipoContratoService } from '@features/maestros/tipos-contrato/servicios/tipo-contrato.service';
import { textoRecortado } from '@shared/utilidades/validadores';

import { LIMITES_CONTRATO, aniosParaCrear } from '../../../modelos/contrato';
import { ContratoService } from '../../../servicios/contrato.service';

type Campo = 'tipoContratoId' | 'anio' | 'responsableId' | 'objeto';

/**
 * Nuevo contrato: con tipo, vigencia, abogado responsable y objeto el backend asigna el siguiente
 * número de la serie y crea el contrato en trámite. El resto se completa en el expediente.
 */
@Component({
  selector: 'app-contrato-nuevo',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './contrato-nuevo.component.html',
  styleUrl: './contrato-nuevo.component.scss',
})
export class ContratoNuevoComponent {
  private readonly servicio = inject(ContratoService);
  private readonly tiposServicio = inject(TipoContratoService);
  private readonly abogadosServicio = inject(AbogadoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly injector = inject(Injector);

  protected readonly maximoObjeto = LIMITES_CONTRATO.objeto;
  protected readonly anios = aniosParaCrear();

  protected readonly formulario = new FormGroup({
    tipoContratoId: new FormControl<number | null>(null, Validators.required),
    anio: new FormControl<number>(this.anios[0], { nonNullable: true, validators: Validators.required }),
    responsableId: new FormControl<number | null>(null, Validators.required),
    objeto: new FormControl('', {
      nonNullable: true,
      validators: textoRecortado({ obligatorio: true, max: LIMITES_CONTRATO.objeto }),
    }),
  });

  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly tipos = signal<TipoContrato[]>([]);
  protected readonly abogados = signal<{ id: number; nombre: string }[]>([]);
  protected readonly guardando = signal(false);
  protected readonly intentos = signal(0);
  protected readonly errorGeneral = signal<string | null>(null);

  /** Número que recibiría el contrato. Informativo: lo asigna el backend al guardar. */
  protected readonly siguienteNumero = toSignal(
    combineLatest([
      this.formulario.controls.tipoContratoId.valueChanges.pipe(startWith(null)),
      this.formulario.controls.anio.valueChanges.pipe(startWith(this.anios[0])),
    ]).pipe(
      switchMap(([tipoId, anio]) => {
        const tipo = this.tipos().find((t) => t.id === Number(tipoId));
        return tipo
          ? this.tiposServicio.consultarConsecutivo(tipo.serieId, Number(anio)).pipe(
              map((c) => c.siguienteNumero),
              catchError(() => of(null)),
            )
          : of(null);
      }),
    ),
    { initialValue: null },
  );

  constructor() {
    this.cargar();
    // Un error del servidor sobre un campo desaparece cuando el usuario lo cambia.
    this.formulario.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.errorGeneral.set(null));
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({
      tipos: this.tiposServicio.listarTiposActivos(),
      abogados: this.abogadosServicio.listar(true),
    }).subscribe({
      next: ({ tipos, abogados }) => {
        this.tipos.set(tipos);
        this.abogados.set(abogados.map((a: Abogado) => ({ id: a.id, nombre: nombreCompleto(a) })));
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected mensajeError(campo: Campo): string | null {
    const control = this.formulario.controls[campo];
    if (!control.errors || !(control.touched || this.intentos() > 0)) {
      return null;
    }
    if (control.errors['servidor']) {
      return control.errors['servidor'] as string;
    }
    if (control.errors['required']) {
      return {
        tipoContratoId: 'Elija el tipo de contrato.',
        anio: 'Elija la vigencia.',
        responsableId: 'Elija el abogado responsable.',
        objeto: 'Escriba el objeto del contrato.',
      }[campo];
    }
    if (control.errors['maxlength']) {
      return `El objeto admite máximo ${LIMITES_CONTRATO.objeto} caracteres.`;
    }
    return 'Revise este campo.';
  }

  protected guardar(): void {
    this.intentos.update((n) => n + 1);
    this.errorGeneral.set(null);
    if (this.formulario.invalid || this.guardando()) {
      this.formulario.markAllAsTouched();
      this.enfocarError();
      return;
    }
    const v = this.formulario.getRawValue();
    this.guardando.set(true);
    this.servicio
      .crear({
        tipoContratoId: Number(v.tipoContratoId),
        anio: Number(v.anio),
        responsableId: Number(v.responsableId),
        objeto: v.objeto.trim(),
      })
      .subscribe({
        next: (contrato) => {
          this.guardando.set(false);
          this.formulario.markAsPristine();
          this.notificaciones.exito(
            `Se asignó el número ${contrato.numero}`,
            'El contrato quedó en trámite. Complete sus datos y guárdelos cuando los tenga.',
          );
          this.router.navigate(['..', contrato.id], { relativeTo: this.ruta });
        },
        error: (error: unknown) => {
          this.guardando.set(false);
          this.mostrarErrorServidor(aErrorRespuesta(error));
        },
      });
  }

  /** Ubica el error del backend en su campo; si no se reconoce, lo muestra arriba del formulario. */
  private mostrarErrorServidor(error: ErrorRespuesta): void {
    let ubicado = false;
    for (const [clave, mensaje] of Object.entries(error.errores ?? {})) {
      const campo = clave.split('.').pop() as Campo;
      if (campo in this.formulario.controls) {
        this.formulario.controls[campo].setErrors({ servidor: mensaje });
        ubicado = true;
      }
    }
    if (!ubicado) {
      const m = error.mensaje.toLowerCase();
      const campo: Campo | null = m.includes('año')
        ? 'anio'
        : m.includes('tipo de contrato') || m.includes('serie')
          ? 'tipoContratoId'
          : m.includes('abogado') || m.includes('responsable')
            ? 'responsableId'
            : null;
      if (campo) {
        this.formulario.controls[campo].setErrors({ servidor: error.mensaje });
        ubicado = true;
      }
    }
    if (!ubicado) {
      this.errorGeneral.set(error.mensaje);
    }
    this.enfocarError();
  }

  private enfocarError(): void {
    afterNextRender(
      () => document.querySelector<HTMLElement>('form [aria-invalid="true"], .error-general')?.focus(),
      { injector: this.injector },
    );
  }
}
