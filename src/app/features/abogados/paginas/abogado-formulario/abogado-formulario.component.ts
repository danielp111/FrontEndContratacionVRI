import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { Component, ElementRef, Injector, OnInit, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, forkJoin, map, of } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { CatalogoItem } from '@features/maestros/catalogos/modelos/catalogo';
import { CatalogoService } from '@features/maestros/catalogos/servicios/catalogo.service';
import { Dependencia } from '@features/maestros/dependencias/modelos/dependencia';
import { DependenciaService } from '@features/maestros/dependencias/servicios/dependencia.service';
import { CODIGO_NIT, PATRON_DOCUMENTO, PATRON_TELEFONO, hoyIso } from '@features/terceros/modelos/tercero';
import { PATRON_CORREO_UNICAUCA } from '@features/usuarios/modelos/usuario';
import { Usuario } from '@features/usuarios/modelos/usuario';
import { UsuarioService } from '@features/usuarios/servicios/usuario.service';
import { textoONulo, textoRecortado } from '@shared/utilidades/validadores';

import {
  Abogado,
  AbogadoPeticion,
  ETIQUETAS_VINCULACION,
  LIMITES_ABOGADO,
  TipoVinculacion,
  nombreCompleto,
} from '../../modelos/abogado';
import { AbogadoService } from '../../servicios/abogado.service';

type Campo =
  | 'usuarioId'
  | 'tipoIdentificacionId'
  | 'numeroDocumento'
  | 'nombres'
  | 'apellidos'
  | 'tipoVinculacion'
  | 'cargo'
  | 'dependenciaId'
  | 'fechaIngreso'
  | 'correoInstitucional'
  | 'telefono'
  | 'tarjetaProfesional';

interface DefinicionCampo {
  campo: Campo;
  etiqueta: string;
  control: FormControl<string>;
  obligatorio?: boolean;
  tipo?: 'text' | 'email' | 'tel' | 'date';
  ayuda?: string;
  columna: string;
}

/** Correo institucional opcional: si viene, @unicauca.edu.co (regla del backend). */
export function correoUnicaucaOpcional(control: AbstractControl<string>): ValidationErrors | null {
  const correo = (control.value ?? '').trim();
  if (correo === '') return null;
  if (Validators.email({ value: correo } as AbstractControl)) return { email: true };
  return PATRON_CORREO_UNICAUCA.test(correo) ? null : { dominio: true };
}

function fechaNoFutura(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && control.value > hoyIso() ? { futura: true } : null;
}

const TIPO_IDENTIFICACION = 'TIPO_IDENTIFICACION';
const CODIGO_CEDULA = 'CC';

const MENSAJES_OBLIGATORIO: Partial<Record<Campo, string>> = {
  usuarioId: 'Elija la cuenta con la que el abogado inicia sesión.',
  tipoIdentificacionId: 'Elija el tipo de identificación.',
  numeroDocumento: 'Escriba el número de documento.',
  nombres: 'Escriba los nombres.',
  apellidos: 'Escriba los apellidos.',
  tipoVinculacion: 'Elija el tipo de vinculación.',
};

/**
 * Crear (`/abogados/nuevo`, opcionalmente con `?usuario=` desde Usuarios) o editar
 * (`/abogados/:id/editar`) los datos de un abogado. Solo ADMIN guarda; el vicerrector los consulta.
 */
@Component({
  selector: 'app-abogado-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, NgTemplateOutlet],
  templateUrl: './abogado-formulario.component.html',
  styleUrl: './abogado-formulario.component.scss',
})
export class AbogadoFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();
  /** `?usuario=` al venir de crear la cuenta en Usuarios: la cuenta queda elegida. */
  readonly usuario = input<string>();

  private readonly servicio = inject(AbogadoService);
  private readonly usuarios = inject(UsuarioService);
  private readonly catalogos = inject(CatalogoService);
  private readonly dependencias = inject(DependenciaService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly vinculaciones: readonly TipoVinculacion[] = ['PLANTA', 'CONTRATISTA'];
  protected readonly etiquetasVinculacion = ETIQUETAS_VINCULACION;
  protected readonly hoy = hoyIso();

  protected readonly formulario = new FormGroup({
    usuarioId: new FormControl<number | null>(null, { validators: [Validators.required] }),
    tipoIdentificacionId: new FormControl<number | null>(null, { validators: [Validators.required] }),
    numeroDocumento: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: LIMITES_ABOGADO.numeroDocumento, patron: PATRON_DOCUMENTO })],
    }),
    nombres: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: LIMITES_ABOGADO.nombres })],
    }),
    apellidos: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: true, max: LIMITES_ABOGADO.apellidos })],
    }),
    tipoVinculacion: new FormControl<TipoVinculacion | null>(null, { validators: [Validators.required] }),
    cargo: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES_ABOGADO.cargo })],
    }),
    dependenciaId: new FormControl<number | null>(null),
    fechaIngreso: new FormControl('', { nonNullable: true, validators: [fechaNoFutura] }),
    correoInstitucional: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES_ABOGADO.correoInstitucional }), correoUnicaucaOpcional],
    }),
    telefono: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES_ABOGADO.telefono, patron: PATRON_TELEFONO })],
    }),
    tarjetaProfesional: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES_ABOGADO.tarjetaProfesional })],
    }),
  });

  private readonly c = this.formulario.controls;

  protected readonly campos = {
    numeroDocumento: { campo: 'numeroDocumento', etiqueta: 'Número de documento', control: this.c.numeroDocumento, obligatorio: true, columna: 'col-sm-6' },
    nombres: { campo: 'nombres', etiqueta: 'Nombres', control: this.c.nombres, obligatorio: true, columna: 'col-md-6' },
    apellidos: { campo: 'apellidos', etiqueta: 'Apellidos', control: this.c.apellidos, obligatorio: true, columna: 'col-md-6' },
    cargo: { campo: 'cargo', etiqueta: 'Cargo', control: this.c.cargo, columna: 'col-md-6', ayuda: 'Ej.: Abogado de contratación.' },
    fechaIngreso: { campo: 'fechaIngreso', etiqueta: 'Fecha de ingreso', control: this.c.fechaIngreso, tipo: 'date', columna: 'col-sm-6 col-md-4' },
    correoInstitucional: {
      campo: 'correoInstitucional',
      etiqueta: 'Otro correo institucional',
      control: this.c.correoInstitucional,
      tipo: 'email',
      ayuda: 'Opcional: solo si es distinto del correo de la cuenta. Debe ser @unicauca.edu.co.',
      columna: 'col-md-6',
    },
    telefono: { campo: 'telefono', etiqueta: 'Teléfono', control: this.c.telefono, tipo: 'tel', columna: 'col-sm-6 col-md-3' },
    tarjetaProfesional: { campo: 'tarjetaProfesional', etiqueta: 'Tarjeta profesional', control: this.c.tarjetaProfesional, columna: 'col-sm-6 col-md-3' },
  } satisfies Record<string, DefinicionCampo>;

  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly abogado = signal<Abogado | null>(null);
  private readonly tipos = signal<CatalogoItem[]>([]);
  private readonly listaDependencias = signal<Dependencia[]>([]);
  /** Cuentas con rol ABOGADO sin datos de abogado (más la actual). Solo las consulta ADMIN. */
  protected readonly cuentasLibres = signal<Usuario[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  private readonly intentos = signal(0);

  /** Tipos activos de persona (sin NIT), más el actual aunque se haya inactivado. */
  protected readonly opcionesTipo = computed(() => {
    const actual = this.abogado()?.tipoIdentificacionId;
    return this.tipos()
      .filter((t) => (t.activo && t.codigo !== CODIGO_NIT) || t.id === actual)
      .map((t) => ({ id: t.id, etiqueta: t.activo ? t.etiqueta : `${t.etiqueta} (inactivo)` }));
  });

  /** Dependencias activas, más la actual aunque se haya inactivado. */
  protected readonly opcionesDependencia = computed(() => {
    const actual = this.abogado()?.dependenciaId;
    return this.listaDependencias()
      .filter((d) => d.activo || d.id === actual)
      .map((d) => ({ id: d.id, nombre: d.activo ? d.nombre : `${d.nombre} (inactiva)` }));
  });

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
        mensaje: 'La dirección no corresponde a un abogado. Vuelva al listado y elíjalo de nuevo.',
      });
      return;
    }
    const admin = this.esAdmin();
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({
      tipos: this.catalogos.listarItems(TIPO_IDENTIFICACION),
      dependencias: this.dependencias.listar(),
      abogado: id === null ? of(null) : this.servicio.consultar(id),
      // /api/usuarios es solo para ADMIN: los demás no eligen cuenta.
      usuarios: admin ? this.usuarios.listar({ rol: 'ABOGADO' }) : of([]),
      abogados: admin ? this.servicio.listar() : of([]),
    }).subscribe({
      next: ({ tipos, dependencias, abogado, usuarios, abogados }) => {
        this.tipos.set(tipos);
        this.listaDependencias.set(dependencias);
        const ocupadas = new Set(abogados.filter((a) => a.id !== abogado?.id).map((a) => a.usuarioId));
        this.cuentasLibres.set(
          usuarios.filter((u) => !ocupadas.has(u.id) && (u.activo || u.id === abogado?.usuarioId)),
        );
        if (abogado) {
          this.llenar(abogado);
        } else {
          this.proponerValores();
        }
        if (!admin) {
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

  protected etiquetaCuenta(u: Usuario): string {
    return `${u.nombre} — ${u.correo}${u.activo ? '' : ' (inactiva)'}`;
  }

  protected mensajeError(campo: Campo): string | null {
    this.intentos();
    const control: AbstractControl = this.c[campo];
    if (control.disabled || control.valid || !control.touched) {
      return null;
    }
    const errores = control.errors ?? {};
    if (errores['servidor']) return errores['servidor'] as string;
    if (errores['required']) return MENSAJES_OBLIGATORIO[campo] ?? 'Este campo es obligatorio.';
    if (errores['maxlength']) {
      return `Admite máximo ${(errores['maxlength'] as { requiredLength: number }).requiredLength} caracteres.`;
    }
    if (errores['email']) return 'Escriba un correo válido, por ejemplo nombre@unicauca.edu.co.';
    if (errores['dominio']) return 'El correo institucional debe ser del dominio @unicauca.edu.co.';
    if (errores['futura']) return 'La fecha de ingreso no puede ser posterior a hoy.';
    if (errores['pattern']) {
      return campo === 'numeroDocumento'
        ? 'Use solo números, letras y guiones, sin puntos ni espacios.'
        : 'Use solo números, espacios y los signos + - ( ).';
    }
    return null;
  }

  protected guardar(): void {
    this.formulario.markAllAsTouched();
    this.intentos.update((n) => n + 1);
    if (this.formulario.invalid) {
      this.enfocarPrimerError();
      return;
    }
    const v = this.formulario.getRawValue();
    const peticion: AbogadoPeticion = {
      usuarioId: v.usuarioId!,
      tipoIdentificacionId: v.tipoIdentificacionId!,
      numeroDocumento: v.numeroDocumento.trim(),
      nombres: v.nombres.trim(),
      apellidos: v.apellidos.trim(),
      correoInstitucional: textoONulo(v.correoInstitucional)?.toLowerCase() ?? null,
      telefono: textoONulo(v.telefono),
      tarjetaProfesional: textoONulo(v.tarjetaProfesional),
      cargo: textoONulo(v.cargo),
      tipoVinculacion: v.tipoVinculacion!,
      dependenciaId: v.dependenciaId,
      fechaIngreso: v.fechaIngreso || null,
    };
    const id = this.idNumerico();
    const solicitud: Observable<Abogado> =
      id === null ? this.servicio.crear(peticion) : this.servicio.actualizar(id, peticion);

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          id === null ? 'Abogado registrado' : 'Cambios guardados',
          id === null
            ? `${nombreCompleto(guardado)} ya puede ser responsable de contratos.`
            : `Se actualizaron los datos de ${nombreCompleto(guardado)}.`,
        );
        void this.router.navigate(['/abogados']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudieron guardar los datos del abogado', respuesta.mensaje);
        }
      },
    });
  }

  private llenar(a: Abogado): void {
    this.abogado.set(a);
    this.formulario.setValue(
      {
        usuarioId: a.usuarioId,
        tipoIdentificacionId: a.tipoIdentificacionId,
        numeroDocumento: a.numeroDocumento,
        nombres: a.nombres,
        apellidos: a.apellidos,
        tipoVinculacion: a.tipoVinculacion,
        cargo: a.cargo ?? '',
        dependenciaId: a.dependenciaId,
        fechaIngreso: a.fechaIngreso ?? '',
        correoInstitucional: a.correoInstitucional ?? '',
        telefono: a.telefono ?? '',
        tarjetaProfesional: a.tarjetaProfesional ?? '',
      },
      { emitEvent: false },
    );
  }

  /** Al crear: cédula de ciudadanía y, si viene de Usuarios, la cuenta recién creada. */
  private proponerValores(): void {
    const cedula = this.tipos().find((t) => t.codigo === CODIGO_CEDULA && t.activo);
    this.c.tipoIdentificacionId.setValue(cedula?.id ?? null);
    const cuenta = Number(this.usuario());
    if (this.cuentasLibres().some((u) => u.id === cuenta)) {
      this.c.usuarioId.setValue(cuenta);
    }
  }

  private asignarErrorDeCampo(error: ErrorRespuesta): boolean {
    let asignado = false;
    for (const [campo, mensaje] of Object.entries(error.errores ?? {})) {
      const control = this.c[campo as Campo] as AbstractControl | undefined;
      if (control?.enabled) {
        control.setErrors({ servidor: mensaje });
        asignado = true;
      }
    }
    if (!asignado) {
      const campo = this.campoDelMensaje(error);
      if (campo && this.c[campo].enabled) {
        this.c[campo].setErrors({ servidor: error.mensaje });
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
    const mensaje = error.mensaje.toLowerCase();
    if (error.codigoHttp === 409) {
      return mensaje.includes('usuario') ? 'usuarioId' : 'numeroDocumento';
    }
    if (error.codigoHttp !== 400) return null;
    if (mensaje.includes('usuario')) return 'usuarioId';
    if (mensaje.includes('dependencia')) return 'dependenciaId';
    if (mensaje.includes('tipo de identificaci')) return 'tipoIdentificacionId';
    return null;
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
