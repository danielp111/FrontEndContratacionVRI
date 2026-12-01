import { DatePipe } from '@angular/common';
import { Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, input, signal } from '@angular/core';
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
import { Observable, map } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { SelectorPersonaComponent } from '@features/terceros/componentes/selector-persona/selector-persona.component';
import { PersonaElegida } from '@features/terceros/modelos/tercero';
import { textoRecortado } from '@shared/utilidades/validadores';

import {
  BPIN_MAX,
  CODIGO_PROYECTO_MAX,
  NOMBRE_PROYECTO_MAX,
  Proyecto,
  ProyectoActualizarPeticion,
  etiquetaProyecto,
  limpiarBpin,
} from '../../modelos/proyecto';
import { ProyectoService } from '../../servicios/proyecto.service';

type Campo = 'idProyecto' | 'nombre' | 'director' | 'bpin';

/** Nombre del campo en los errores del backend → control del formulario. */
const CAMPO_DEL_BACKEND: Record<string, Campo> = { directorTerceroId: 'director' };

/** Código institucional: número entero positivo que cabe en el INT del backend. */
function codigoValido(control: AbstractControl<string>): ValidationErrors | null {
  const texto = (control.value ?? '').trim();
  if (texto === '') return { required: true };
  if (!/^\d+$/.test(texto)) return { pattern: true };
  const numero = Number(texto);
  return numero < 1 || numero > CODIGO_PROYECTO_MAX ? { rango: true } : null;
}

/** BPIN opcional: solo dígitos (los espacios se quitan) y máximo 20. */
function bpinValido(control: AbstractControl<string>): ValidationErrors | null {
  const bpin = limpiarBpin(control.value ?? '');
  if (bpin === '') return null;
  if (!/^\d+$/.test(bpin)) return { pattern: true };
  return bpin.length > BPIN_MAX ? { maxlength: { requiredLength: BPIN_MAX } } : null;
}

/**
 * Crear (`/proyectos/nuevo`) o editar (`/proyectos/:idProyecto/editar`) un proyecto. El código se
 * digita al crear y no cambia después. ADMIN y ABOGADO crean; solo ADMIN edita. Los demás roles ven el
 * formulario de solo lectura.
 */
@Component({
  selector: 'app-proyecto-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, SelectorPersonaComponent],
  templateUrl: './proyecto-formulario.component.html',
  styleUrl: './proyecto-formulario.component.scss',
})
export class ProyectoFormularioComponent implements OnInit {
  /** Parámetro `:idProyecto` de la ruta; no viene al crear. */
  readonly idProyecto = input<string>();

  private readonly servicio = inject(ProyectoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly usuario = inject(UsuarioActualService);

  protected readonly nombreMax = NOMBRE_PROYECTO_MAX;

  protected readonly formulario = new FormGroup({
    idProyecto: new FormControl('', { nonNullable: true, validators: [codigoValido] }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: NOMBRE_PROYECTO_MAX })],
    }),
    director: new FormControl<PersonaElegida | null>(null, { validators: [Validators.required] }),
    bpin: new FormControl('', { nonNullable: true, validators: [bpinValido] }),
  });

  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly esEdicion = computed(() => this.idProyecto() !== undefined);
  /** Crear: ADMIN y ABOGADO. Editar: solo ADMIN. */
  protected readonly puedeGuardar = computed(() =>
    this.esEdicion() ? this.usuario.esAdmin() : this.usuario.puedeCrearProyectosYTerceros(),
  );
  protected readonly proyecto = signal<Proyecto | null>(null);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  /** Se incrementa al enviar para que la plantilla vuelva a leer los errores de los controles. */
  private readonly intentos = signal(0);

  /** "5019 - Nombre del proyecto", como se verá en el selector del contrato. */
  protected readonly vistaPrevia = computed(() => {
    const { idProyecto, nombre } = this.valores();
    return idProyecto.trim() && nombre.trim() ? etiquetaProyecto(Number(idProyecto.trim()), nombre.trim()) : null;
  });

  /** BPIN tal como se guardará, si el usuario escribió espacios. */
  protected readonly bpinLimpio = computed(() => {
    const bpin = this.valores().bpin;
    return /\s/.test(bpin.trim()) ? limpiarBpin(bpin) : null;
  });

  ngOnInit(): void {
    if (!this.esEdicion()) {
      if (!this.puedeGuardar()) {
        this.formulario.disable({ emitEvent: false });
      }
      return;
    }
    const codigo = this.codigoNumerico();
    if (codigo === null) {
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a un proyecto. Vuelva al listado y elíjalo de nuevo.',
      });
    } else {
      this.cargar(codigo);
    }
  }

  protected cargar(codigo: number): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.consultar(codigo).subscribe({
      next: (proyecto) => {
        this.proyecto.set(proyecto);
        this.formulario.setValue({
          idProyecto: String(proyecto.idProyecto),
          nombre: proyecto.nombre,
          director: {
            id: proyecto.directorTerceroId,
            nombre: proyecto.directorNombre,
            documento: proyecto.directorDocumento,
          },
          bpin: proyecto.bpin ?? '',
        });
        // El código no cambia nunca después de crear el proyecto.
        this.formulario.controls.idProyecto.disable();
        if (!this.puedeGuardar()) {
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

  protected reintentarCarga(): void {
    const codigo = this.codigoNumerico();
    if (codigo !== null) {
      this.cargar(codigo);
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
    if (errores['servidor']) return errores['servidor'] as string;
    switch (campo) {
      case 'idProyecto':
        if (errores['required']) return 'Escriba el código del proyecto.';
        if (errores['pattern']) return 'El código lleva solo dígitos, sin puntos ni espacios. Ej.: 5019.';
        return 'El código debe ser un número entre 1 y 2147483647.';
      case 'nombre':
        if (errores['maxlength']) return `El nombre admite máximo ${this.nombreMax} caracteres. Acórtelo para continuar.`;
        return 'Escriba el nombre del proyecto.';
      case 'director':
        return 'Busque y elija al director del proyecto.';
      case 'bpin':
        if (errores['maxlength']) return `El BPIN admite máximo ${BPIN_MAX} dígitos.`;
        return 'El BPIN lleva solo dígitos. Puede escribirlo con espacios: el sistema los quita.';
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
    const datos: ProyectoActualizarPeticion = {
      nombre: v.nombre.trim(),
      directorTerceroId: v.director!.id,
      bpin: limpiarBpin(v.bpin) || null,
    };
    const codigo = this.codigoNumerico();
    const solicitud: Observable<Proyecto> =
      codigo === null
        ? this.servicio.crear({ idProyecto: Number(v.idProyecto.trim()), ...datos })
        : this.servicio.actualizar(codigo, datos);

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          codigo === null ? 'Proyecto creado' : 'Cambios guardados',
          codigo === null
            ? `Se creó el proyecto ${etiquetaProyecto(guardado.idProyecto, guardado.nombre)}.`
            : `Se actualizó el proyecto ${guardado.idProyecto}.`,
        );
        void this.router.navigate(['/proyectos']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudo guardar el proyecto', respuesta.mensaje);
        }
      },
    });
  }

  /**
   * Lleva el error del backend al campo que corresponde: validación (`errores`), código repetido (409)
   * o director no válido (400). Devuelve si lo asignó.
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
      const campo: Campo | null =
        error.codigoHttp === 409
          ? 'idProyecto'
          : error.codigoHttp === 400 && error.mensaje.toLowerCase().includes('director')
            ? 'director'
            : null;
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

  /** El foco va al primer campo con error, cuando la plantilla ya lo marcó. */
  private enfocarPrimerError(): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }

  private codigoNumerico(): number | null {
    if (!this.esEdicion()) return null;
    const valor = Number(this.idProyecto());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }
}
