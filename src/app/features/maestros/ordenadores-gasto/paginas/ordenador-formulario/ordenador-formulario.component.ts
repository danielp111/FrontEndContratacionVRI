import { DatePipe, LowerCasePipe } from '@angular/common';
import { Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, map, of } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { SelectorPersonaComponent } from '@features/terceros/componentes/selector-persona/selector-persona.component';
import { PersonaElegida, hoyIso } from '@features/terceros/modelos/tercero';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { textoONulo, textoRecortado } from '@shared/utilidades/validadores';

import {
  ACTO_DELEGACION_MAX,
  CARGO_MAX,
  ETIQUETAS_SITUACION,
  OrdenadorGasto,
  OrdenadorGastoPeticion,
  situacion,
  textoPeriodo,
} from '../../modelos/ordenador-gasto';
import { OrdenadorGastoService } from '../../servicios/ordenador-gasto.service';

type Campo = 'persona' | 'cargo' | 'actoDelegacion' | 'fechaDesde' | 'fechaHasta';

/** Nombre del campo en los errores del backend → control del formulario. */
const CAMPO_DEL_BACKEND: Record<string, Campo> = { terceroId: 'persona' };

/** La fecha hasta, si viene, no puede ser anterior a la fecha desde (regla del servicio). */
function hastaDespuesDeDesde(control: AbstractControl<string>): ValidationErrors | null {
  const desde = control.parent?.get('fechaDesde')?.value as string | undefined;
  return control.value && desde && control.value < desde ? { antesDeDesde: true } : null;
}

/**
 * Crear (`/catalogos/ordenadores-gasto/nuevo`) o editar (`…/:id/editar`) un periodo de ordenador del
 * gasto. Si el periodo ya tiene contratos, la persona, el cargo y la fecha desde quedan fijos (el
 * backend los rechaza con 400): solo se puede cerrar el periodo o corregir la delegación.
 * Solo ADMIN guarda: los demás roles ven el formulario de solo lectura.
 */
@Component({
  selector: 'app-ordenador-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, LowerCasePipe, SelectorPersonaComponent],
  templateUrl: './ordenador-formulario.component.html',
  styleUrl: './ordenador-formulario.component.scss',
})
export class OrdenadorFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(OrdenadorGastoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly cargoMax = CARGO_MAX;
  protected readonly actoMax = ACTO_DELEGACION_MAX;
  protected readonly etiquetasSituacion = ETIQUETAS_SITUACION;
  protected readonly textoPeriodo = textoPeriodo;
  private readonly hoy = hoyIso();

  protected readonly formulario = new FormGroup({
    persona: new FormControl<PersonaElegida | null>(null, { validators: [Validators.required] }),
    cargo: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: CARGO_MAX })],
    }),
    esDelegado: new FormControl(false, { nonNullable: true }),
    // Solo se habilita (y exige) cuando firma por delegación.
    actoDelegacion: new FormControl(
      { value: '', disabled: true },
      { nonNullable: true, validators: [textoRecortado({ obligatorio: true, max: ACTO_DELEGACION_MAX })] },
    ),
    fechaDesde: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    fechaHasta: new FormControl('', { nonNullable: true, validators: [Validators.required, hastaDespuesDeDesde] }),
  });

  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly ordenador = signal<OrdenadorGasto | null>(null);
  /** Los demás periodos, para sugerir cargos ya escritos y mostrar los de la misma persona. */
  private readonly otros = signal<OrdenadorGasto[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  /** Se incrementa al enviar para que la plantilla vuelva a leer los errores de los controles. */
  private readonly intentos = signal(0);

  /** Cargos ya usados, sin repetir (sin distinguir mayúsculas ni tildes), para el autocompletado. */
  protected readonly cargos = computed(() => {
    const vistos = new Map<string, string>();
    for (const o of this.otros()) {
      const clave = normalizarParaBusqueda(o.cargo);
      if (!vistos.has(clave)) vistos.set(clave, o.cargo);
    }
    return [...vistos.values()].sort((a, b) => a.localeCompare(b, 'es'));
  });

  /** Otros periodos de la persona elegida, para ver de un vistazo si se cruzan. */
  protected readonly periodosDeLaPersona = computed(() => {
    const persona = this.valores().persona;
    const propio = this.ordenador()?.id;
    return persona
      ? this.otros()
          .filter((o) => o.terceroId === persona.id && o.id !== propio)
          .map((o) => ({ ...o, situacion: situacion(o, this.hoy) }))
      : [];
  });

  protected readonly situacionActual = computed(() => {
    const o = this.ordenador();
    return o ? situacion(o, this.hoy) : null;
  });

  constructor() {
    this.formulario.controls.esDelegado.valueChanges.pipe(takeUntilDestroyed()).subscribe((delegado) => {
      this.aplicarDelegacion(delegado);
    });
    this.formulario.controls.fechaDesde.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.formulario.controls.fechaHasta.updateValueAndValidity({ emitEvent: false }));
  }

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    const id = this.idNumerico();
    if (this.esEdicion() && id === null) {
      this.cargando.set(false);
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a un periodo de ordenador. Vuelva al listado y elíjalo de nuevo.',
      });
      return;
    }
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({
      todos: this.servicio.listar(),
      ordenador: id === null ? of(null) : this.servicio.consultar(id),
    }).subscribe({
      next: ({ todos, ordenador }) => {
        this.otros.set(todos);
        if (ordenador) {
          this.llenar(ordenador);
        }
        if (!this.esAdmin()) {
          this.formulario.disable({ emitEvent: false });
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
    if (errores['servidor']) return errores['servidor'] as string;
    if (errores['maxlength']) {
      const max = (errores['maxlength'] as { requiredLength: number }).requiredLength;
      return `Admite máximo ${max} caracteres. Acórtelo para continuar.`;
    }
    if (errores['antesDeDesde']) return 'La fecha hasta no puede ser anterior a la fecha desde.';
    switch (campo) {
      case 'persona':
        return 'Busque y elija a la persona que firma.';
      case 'cargo':
        return 'Escriba el cargo con el que firma.';
      case 'actoDelegacion':
        return 'Escriba el número y la fecha de la resolución de delegación.';
      case 'fechaDesde':
        return 'Elija desde qué fecha firma.';
      case 'fechaHasta':
        return 'Elija hasta qué fecha firma.';
      default:
        return null;
    }
  }

  protected guardar(): void {
    this.formulario.markAllAsTouched();
    this.intentos.update((n) => n + 1);
    if (this.formulario.invalid) {
      this.enfocarPrimerError();
      return;
    }

    const v = this.formulario.getRawValue();
    const peticion: OrdenadorGastoPeticion = {
      terceroId: v.persona!.id,
      cargo: v.cargo.trim(),
      esDelegado: v.esDelegado,
      actoDelegacion: v.esDelegado ? textoONulo(v.actoDelegacion) : null,
      fechaDesde: v.fechaDesde,
      fechaHasta: v.fechaHasta,
    };
    const id = this.idNumerico();
    const solicitud = id === null ? this.servicio.crear(peticion) : this.servicio.actualizar(id, peticion);

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          id === null ? 'Periodo creado' : 'Cambios guardados',
          `${guardado.etiqueta}: ${textoPeriodo(guardado)}.`,
        );
        void this.router.navigate(['/catalogos/ordenadores-gasto']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudo guardar el periodo', respuesta.mensaje);
        }
      },
    });
  }

  private llenar(o: OrdenadorGasto): void {
    this.ordenador.set(o);
    this.formulario.setValue(
      {
        persona: { id: o.terceroId, nombre: o.nombre, documento: o.cedula },
        cargo: o.cargo,
        esDelegado: o.esDelegado,
        actoDelegacion: o.actoDelegacion ?? '',
        fechaDesde: o.fechaDesde,
        fechaHasta: o.fechaHasta ?? '',
      },
      { emitEvent: false },
    );
    this.aplicarDelegacion(o.esDelegado);
    // Con contratos, getRawValue() sigue enviando estos valores sin cambios.
    if (!o.datosEditables) {
      for (const campo of ['persona', 'cargo', 'fechaDesde'] as const) {
        this.formulario.controls[campo].disable({ emitEvent: false });
      }
    }
    this.formulario.updateValueAndValidity();
  }

  /** El acto de delegación solo aplica (y se exige) si firma por delegación. */
  private aplicarDelegacion(delegado: boolean): void {
    const acto = this.formulario.controls.actoDelegacion;
    if (delegado) {
      acto.enable({ emitEvent: false });
    } else {
      acto.disable({ emitEvent: false });
    }
  }

  /**
   * Lleva el error del backend al campo que corresponde: validación (`errores`), periodo que se cruza
   * (409, a las fechas) o reglas del servicio (400) que nombran un campo. Devuelve si lo asignó.
   */
  private asignarErrorDeCampo(error: ErrorRespuesta): boolean {
    let asignado = false;
    for (const [campoBackend, mensaje] of Object.entries(error.errores ?? {})) {
      const campo = CAMPO_DEL_BACKEND[campoBackend] ?? (campoBackend as Campo);
      const control = this.formulario.controls[campo] as AbstractControl | undefined;
      if (control?.enabled) {
        control.setErrors({ servidor: mensaje });
        asignado = true;
      }
    }
    if (!asignado) {
      const campo = this.campoDelMensaje(error);
      if (campo && this.formulario.controls[campo].enabled) {
        this.formulario.controls[campo].setErrors({ servidor: error.mensaje });
        asignado = true;
      }
    }
    if (asignado) {
      this.intentos.update((n) => n + 1);
      this.enfocarPrimerError();
    }
    return asignado;
  }

  private campoDelMensaje(error: ErrorRespuesta): Campo | null {
    if (error.codigoHttp === 409) {
      return this.formulario.controls.fechaDesde.enabled ? 'fechaDesde' : 'fechaHasta';
    }
    if (error.codigoHttp !== 400) return null;
    const mensaje = error.mensaje.toLowerCase();
    if (mensaje.includes('fecha hasta')) return 'fechaHasta';
    if (mensaje.includes('acto de delegaci')) return 'actoDelegacion';
    if (mensaje.includes('persona natural') || mensaje.includes('está inactivo')) return 'persona';
    return null;
  }

  /** El foco va al primer campo con error, cuando la plantilla ya lo marcó. */
  private enfocarPrimerError(): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }

  private idNumerico(): number | null {
    const valor = Number(this.id());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }
}
