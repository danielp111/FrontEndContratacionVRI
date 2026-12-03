import { Component, computed, effect, inject, input, model, output, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

import { aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { documentoConDv } from '@features/terceros/modelos/tercero';
import { OpcionBusqueda, SelectorBusquedaComponent } from '@shared/componentes/selector-busqueda/selector-busqueda.component';
import { formatearFecha } from '@shared/utilidades/formato';

import { ETIQUETAS_ROL_SEGUIMIENTO, RolSeguimiento, Seguimiento, rolesAdmitidos } from '../../modelos/contrato';
import { BuscadoresContratoService } from '../../servicios/buscadores-contrato.service';
import { ContratoService } from '../../servicios/contrato.service';
import { BotonObservacionesComponent } from '../observaciones/boton-observaciones.component';

/**
 * Supervisores e interventores del contrato (`/api/contratos/{id}/seguimientos`). Se guardan aparte
 * del formulario principal, al momento. Exigen que el tipo de seguimiento del contrato ya esté
 * guardado y admita el rol; para cambiar de supervisor se cierra el periodo actual (fecha hasta) y se
 * agrega el nuevo. Si el tipo del formulario aún no está guardado, ofrece guardar el contrato y
 * registrar en un solo paso (`guardarYRegistrar`; la página guarda y llama `abrirRegistro`).
 */
@Component({
  selector: 'app-seccion-seguimiento',
  imports: [ReactiveFormsModule, SelectorBusquedaComponent, BotonObservacionesComponent],
  templateUrl: './seccion-seguimiento.component.html',
  styleUrl: './seccion-seguimiento.component.scss',
})
export class SeccionSeguimientoComponent {
  readonly contratoId = input.required<number>();
  /** Código del tipo de seguimiento guardado en el contrato (SUPERVISOR, INTERVENTOR…). */
  readonly tipoGuardado = input<string | null>(null);
  /** El tipo de seguimiento del formulario es distinto del guardado. */
  readonly tipoSinGuardar = input(false);
  /** Código del tipo de seguimiento elegido en el formulario (guardado o no). */
  readonly tipoFormulario = input<string | null>(null);
  /** La página está guardando el contrato. */
  readonly guardandoContrato = input(false);
  readonly editable = input(true);
  /** AAAA-MM-DD: el periodo no puede empezar antes. */
  readonly fechaSuscripcion = input<string | null>(null);
  /** Mensaje de las reglas del contrato (falta el supervisor para suscribir…). */
  readonly error = input<string | null>(null);
  readonly seguimientos = model.required<Seguimiento[]>();
  /** Pide a la página guardar el contrato (con el tipo nuevo) y luego abrir el registro. */
  readonly guardarYRegistrar = output<void>();

  private readonly servicio = inject(ContratoService);
  private readonly notificaciones = inject(NotificacionService);
  protected readonly buscadores = inject(BuscadoresContratoService);

  protected readonly etiquetasRol = ETIQUETAS_ROL_SEGUIMIENTO;
  protected readonly formatearFecha = formatearFecha;
  protected readonly roles = computed(() => rolesAdmitidos(this.tipoGuardado()));
  protected readonly puedeRegistrar = computed(() => this.editable() && !this.tipoSinGuardar() && this.roles().length > 0);
  /** Roles del tipo elegido en el formulario: los que se registrarán tras guardar. */
  protected readonly rolesFormulario = computed(() => rolesAdmitidos(this.tipoFormulario()));
  /** Texto del rol para los botones: "supervisor", "interventor" o "supervisor o interventor". */
  protected textoRoles(roles: RolSeguimiento[]): string {
    return roles.length === 1 ? this.etiquetasRol[roles[0]].toLowerCase() : 'supervisor o interventor';
  }

  protected readonly formulario = new FormGroup({
    rol: new FormControl<RolSeguimiento | null>(null, Validators.required),
    tercero: new FormControl<OpcionBusqueda | null>(null, Validators.required),
    desde: new FormControl('', { nonNullable: true, validators: Validators.required }),
    hasta: new FormControl('', { nonNullable: true }),
  });

  /** null: cerrado; 0: agregando; id: editando ese periodo. */
  protected readonly editando = signal<number | null>(null);
  protected readonly guardando = signal(false);
  protected readonly intento = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  /** El rol del formulario, para escoger el buscador (supervisor: persona natural). */
  protected readonly rolElegido = signal<RolSeguimiento | null>(null);

  constructor() {
    this.formulario.controls.rol.valueChanges.subscribe((rol) => {
      if (rol !== this.rolElegido()) {
        this.rolElegido.set(rol);
      }
    });
    // Si el tipo de seguimiento cambia y el formulario queda abierto con un rol que ya no aplica, se cierra.
    effect(() => {
      const roles = this.roles();
      const rol = this.rolElegido();
      if (this.editando() === 0 && rol && !roles.includes(rol)) {
        this.editando.set(null);
      }
    });
  }

  protected documento(s: Seguimiento): string {
    return `${s.tipoIdentificacion} ${documentoConDv(s.numeroDocumento, s.dv)}`;
  }

  /** Abre el formulario para registrar (la página lo llama después de guardar el tipo). */
  abrirRegistro(): void {
    if (this.puedeRegistrar()) {
      this.agregar();
    }
  }

  protected irAlTipo(): void {
    const campo = document.getElementById('c-tipo-seguimiento');
    campo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    campo?.focus({ preventScroll: true });
  }

  protected agregar(): void {
    const roles = this.roles();
    // Propone el rol que aún falta.
    const sinRegistrar = roles.find((r) => !this.seguimientos().some((s) => s.rol === r && s.vigente)) ?? roles[0];
    this.formulario.reset({ rol: sinRegistrar ?? null, tercero: null, desde: this.fechaSuscripcion() ?? '', hasta: '' });
    this.rolElegido.set(sinRegistrar ?? null);
    this.prepararFormulario(0);
  }

  protected editar(s: Seguimiento): void {
    this.formulario.reset({
      rol: s.rol,
      tercero: { id: s.terceroId, texto: s.nombre, detalle: this.documento(s) },
      desde: s.desde,
      hasta: s.hasta ?? '',
    });
    this.rolElegido.set(s.rol);
    this.prepararFormulario(s.id);
  }

  protected cancelar(): void {
    this.editando.set(null);
  }

  protected mensajeError(campo: 'rol' | 'tercero' | 'desde' | 'hasta'): string | null {
    const c = this.formulario.controls[campo];
    if (campo === 'hasta') {
      const { desde, hasta } = this.formulario.getRawValue();
      return (this.intento() || c.touched) && hasta && desde && hasta < desde
        ? 'La fecha hasta no puede ser anterior a la fecha desde.'
        : null;
    }
    if (!c.errors || !(this.intento() || c.touched)) {
      return null;
    }
    return {
      rol: 'Elija el rol.',
      tercero: 'Elija a la persona o entidad.',
      desde: 'Escriba desde qué fecha hace el seguimiento.',
    }[campo];
  }

  protected guardar(): void {
    this.intento.set(true);
    this.errorServidor.set(null);
    const id = this.editando();
    if (this.formulario.invalid || this.mensajeError('hasta') || id === null || this.guardando()) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const peticion = { rol: v.rol!, terceroId: v.tercero!.id, desde: v.desde, hasta: v.hasta || null };
    this.guardando.set(true);
    const solicitud =
      id === 0
        ? this.servicio.crearSeguimiento(this.contratoId(), peticion)
        : this.servicio.actualizarSeguimiento(this.contratoId(), id, peticion);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.editando.set(null);
        this.seguimientos.update((lista) =>
          id === 0 ? [...lista, guardado] : lista.map((s) => (s.id === guardado.id ? guardado : s)),
        );
        this.notificaciones.exito(
          id === 0 ? `${this.etiquetasRol[guardado.rol]} registrado` : 'Periodo actualizado',
          `${guardado.nombre}, desde el ${formatearFecha(guardado.desde)}${guardado.hasta ? ' hasta el ' + formatearFecha(guardado.hasta) : ''}.`,
        );
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.errorServidor.set(aErrorRespuesta(error).mensaje);
      },
    });
  }

  private prepararFormulario(id: number): void {
    this.intento.set(false);
    this.errorServidor.set(null);
    this.editando.set(id);
  }
}
