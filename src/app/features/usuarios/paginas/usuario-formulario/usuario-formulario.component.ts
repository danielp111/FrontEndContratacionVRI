import { DatePipe } from '@angular/common';
import { Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, map } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { ETIQUETAS_ROL, Rol } from '@core/modelos/rol';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { textoRecortado } from '@shared/utilidades/validadores';

import {
  CORREO_USUARIO_MAX,
  DESCRIPCIONES_ROL,
  NOMBRE_USUARIO_MAX,
  PATRON_CORREO_UNICAUCA,
  Usuario,
  UsuarioPeticion,
} from '../../modelos/usuario';
import { UsuarioService } from '../../servicios/usuario.service';

type Campo = 'correo' | 'nombre' | 'rol';

/** Correo institucional (el backend rechaza cualquier otro dominio). */
function correoUnicauca(control: AbstractControl<string>): ValidationErrors | null {
  const correo = (control.value ?? '').trim();
  if (correo === '') return { required: true };
  if (correo.length > CORREO_USUARIO_MAX) return { maxlength: true };
  if (Validators.email({ value: correo } as AbstractControl)) return { email: true };
  return PATRON_CORREO_UNICAUCA.test(correo) ? null : { dominio: true };
}

/**
 * Crear (`/usuarios/nuevo`) o editar (`/usuarios/:id/editar`) una cuenta. Solo ADMIN.
 * - Si la persona ya ingresó con Google, su correo queda fijo.
 * - El administrador no puede cambiarse su propio rol (perdería el acceso).
 * - Al crear una cuenta de abogado, lleva a registrar sus datos de abogado.
 */
@Component({
  selector: 'app-usuario-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './usuario-formulario.component.html',
  styleUrl: './usuario-formulario.component.scss',
})
export class UsuarioFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(UsuarioService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly usuarioActual = inject(UsuarioActualService).usuario;

  protected readonly roles: readonly Rol[] = ['ADMIN', 'ABOGADO', 'VICERRECTOR'];
  protected readonly etiquetasRol = ETIQUETAS_ROL;
  protected readonly descripcionesRol = DESCRIPCIONES_ROL;
  protected readonly nombreMax = NOMBRE_USUARIO_MAX;

  protected readonly formulario = new FormGroup({
    correo: new FormControl('', { nonNullable: true, validators: [correoUnicauca] }),
    nombre: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: NOMBRE_USUARIO_MAX })],
    }),
    rol: new FormControl<Rol | null>(null, { validators: [Validators.required] }),
  });

  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly usuario = signal<Usuario | null>(null);
  /** Está editando su propia cuenta. */
  protected readonly esUsted = computed(() => {
    const u = this.usuario();
    return u !== null && u.id === this.usuarioActual()?.id;
  });
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  private readonly intentos = signal(0);

  ngOnInit(): void {
    if (!this.esEdicion()) return;
    const id = this.idNumerico();
    if (id === null) {
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a un usuario. Vuelva al listado y elíjalo de nuevo.',
      });
    } else {
      this.cargar(id);
    }
  }

  protected cargar(id: number): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.consultar(id).subscribe({
      next: (usuario) => {
        this.usuario.set(usuario);
        this.formulario.setValue({ correo: usuario.correo, nombre: usuario.nombre, rol: usuario.rol });
        // getRawValue() sigue enviando los campos fijos sin cambios.
        if (usuario.vinculadoConGoogle) {
          this.formulario.controls.correo.disable();
        }
        if (this.esUsted()) {
          this.formulario.controls.rol.disable();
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
    if (id !== null) this.cargar(id);
  }

  protected mensajeError(campo: Campo): string | null {
    this.intentos();
    const control: AbstractControl = this.formulario.controls[campo];
    if (control.disabled || control.valid || !control.touched) {
      return null;
    }
    const errores = control.errors ?? {};
    if (errores['servidor']) return errores['servidor'] as string;
    switch (campo) {
      case 'correo':
        if (errores['required']) return 'Escriba el correo institucional de la persona.';
        if (errores['maxlength']) return `El correo admite máximo ${CORREO_USUARIO_MAX} caracteres.`;
        if (errores['email']) return 'Escriba un correo válido, por ejemplo nombre@unicauca.edu.co.';
        return 'El correo debe ser del dominio @unicauca.edu.co: con él la persona inicia sesión con Google.';
      case 'nombre':
        if (errores['maxlength']) return `El nombre admite máximo ${this.nombreMax} caracteres.`;
        return 'Escriba el nombre de la persona.';
      case 'rol':
        return 'Elija el rol.';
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
    const peticion: UsuarioPeticion = { correo: v.correo.trim().toLowerCase(), nombre: v.nombre.trim(), rol: v.rol! };
    const id = this.idNumerico();
    const solicitud: Observable<Usuario> =
      id === null ? this.servicio.crear(peticion) : this.servicio.actualizar(id, peticion);

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        if (id === null && guardado.rol === 'ABOGADO') {
          // Sin datos de abogado no puede ser responsable de contratos: se registran enseguida.
          this.notificaciones.exito(
            'Usuario creado',
            `Ahora registre los datos de abogado de ${guardado.nombre} para que pueda tener contratos.`,
          );
          void this.router.navigate(['/abogados/nuevo'], { queryParams: { usuario: guardado.id } });
          return;
        }
        this.notificaciones.exito(
          id === null ? 'Usuario creado' : 'Cambios guardados',
          id === null
            ? `${guardado.nombre} ya puede iniciar sesión con ${guardado.correo}.`
            : `Se actualizó la cuenta de ${guardado.nombre}.`,
        );
        void this.router.navigate(['/usuarios']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudo guardar el usuario', respuesta.mensaje);
        }
      },
    });
  }

  /** Validación (`errores`), correo repetido (409) o reglas del servicio sobre el rol o el correo (400). */
  private asignarErrorDeCampo(error: ErrorRespuesta): boolean {
    let asignado = false;
    for (const [campo, mensaje] of Object.entries(error.errores ?? {})) {
      const control = this.formulario.controls[campo as Campo] as AbstractControl | undefined;
      if (control?.enabled) {
        control.setErrors({ servidor: mensaje });
        asignado = true;
      }
    }
    if (!asignado) {
      const mensaje = error.mensaje.toLowerCase();
      const campo: Campo | null =
        error.codigoHttp === 409 || (error.codigoHttp === 400 && mensaje.includes('correo no se puede'))
          ? 'correo'
          : error.codigoHttp === 400 && mensaje.includes('rol')
            ? 'rol'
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

  private enfocarPrimerError(): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }

  private idNumerico(): number | null {
    if (!this.esEdicion()) return null;
    const valor = Number(this.id());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }
}
