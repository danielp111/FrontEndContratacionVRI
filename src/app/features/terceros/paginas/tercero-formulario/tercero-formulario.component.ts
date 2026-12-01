import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, forkJoin, map, of } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ENLACES_INSTITUCIONALES } from '@core/configuracion/aplicacion';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { CatalogoItem } from '@features/maestros/catalogos/modelos/catalogo';
import { CatalogoService } from '@features/maestros/catalogos/servicios/catalogo.service';
import { textoONulo, textoRecortado } from '@shared/utilidades/validadores';

import { SelectorPersonaComponent } from '../../componentes/selector-persona/selector-persona.component';
import {
  CODIGO_NIT,
  ETIQUETAS_NATURALEZA,
  LIMITES,
  Naturaleza,
  PATRON_DOCUMENTO,
  PATRON_NIT,
  PATRON_TELEFONO,
  PersonaElegida,
  PersonaJuridicaPeticion,
  PersonaNaturalPeticion,
  Tercero,
  calcularDv,
  calcularEdad,
  hoyIso,
} from '../../modelos/tercero';
import { TerceroService } from '../../servicios/tercero.service';

/** Catálogo de los tipos de identificación. */
const TIPO_IDENTIFICACION = 'TIPO_IDENTIFICACION';
/** Tipo que se propone al crear una persona natural. */
const CODIGO_CEDULA = 'CC';

type CampoTexto = keyof typeof LIMITES;
type Campo = CampoTexto | 'tipoIdentificacionId' | 'fechaNacimiento' | 'fechaExpedicion' | 'representanteLegal';

/** Definición de un campo de texto o fecha, para pintarlo con la misma plantilla. */
interface DefinicionCampo {
  campo: Campo;
  etiqueta: string;
  control: FormControl<string>;
  obligatorio?: boolean;
  tipo?: 'text' | 'email' | 'tel' | 'date';
  autocomplete?: string;
  ayuda?: string;
  mayusculas?: boolean;
  /** Clases de columna de Bootstrap. */
  columna: string;
}

/** Correo con formato válido (el backend usa `@Email`). Vacío es válido: los correos son opcionales. */
function correoValido(control: AbstractControl<string>): ValidationErrors | null {
  const texto = (control.value ?? '').trim();
  return texto === '' ? null : Validators.email({ value: texto } as AbstractControl);
}

/** `@Past` del backend: anterior a hoy. */
function fechaPasada(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && control.value >= hoyIso() ? { futura: true } : null;
}

/** `@PastOrPresent` del backend: hoy o antes. */
function fechaNoFutura(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && control.value > hoyIso() ? { futura: true } : null;
}

/** La expedición del documento no puede ser anterior al nacimiento (regla del servicio). */
function expedicionDespuesDeNacimiento(control: AbstractControl<string>): ValidationErrors | null {
  const nacimiento = control.parent?.get('fechaNacimiento')?.value as string | undefined;
  return control.value && nacimiento && control.value < nacimiento ? { antesDeNacimiento: true } : null;
}

const texto = (max: number, obligatorio = false, ...otros: ValidatorFn[]) =>
  new FormControl('', { nonNullable: true, validators: [textoRecortado({ obligatorio, max }), ...otros] });

const MENSAJES_OBLIGATORIO: Partial<Record<Campo, string>> = {
  tipoIdentificacionId: 'Elija el tipo de identificación.',
  numeroDocumento: 'Escriba el número de documento.',
  nombres: 'Escriba los nombres.',
  apellidos: 'Escriba los apellidos.',
  razonSocial: 'Escriba la razón social.',
};

/** Nombre del campo en los errores del backend → control del formulario. */
const CAMPO_DEL_BACKEND: Record<string, Campo> = { representanteLegalId: 'representanteLegal' };

/**
 * Crear (`/terceros/nuevo`) o editar (`/terceros/:id/editar`) un tercero. Persona natural y jurídica
 * comparten el formulario: los campos propios de cada una van en un subgrupo que se habilita según la
 * naturaleza (que no cambia después de crear). Obligatorios y límites son los de los DTOPeticion del
 * backend; el DV del NIT y la edad se calculan y se muestran sin poder editarse.
 * ADMIN y ABOGADO crean; solo ADMIN edita. Los demás ven el formulario de solo lectura.
 */
@Component({
  selector: 'app-tercero-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, NgTemplateOutlet, SelectorPersonaComponent],
  templateUrl: './tercero-formulario.component.html',
  styleUrl: './tercero-formulario.component.scss',
})
export class TerceroFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(TerceroService);
  private readonly catalogos = inject(CatalogoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly usuario = inject(UsuarioActualService);

  protected readonly etiquetasNaturaleza = ETIQUETAS_NATURALEZA;
  protected readonly urlPoliticaDatos = ENLACES_INSTITUCIONALES.politicaProteccionDatos;
  protected readonly hoy = hoyIso();

  protected readonly formulario = new FormGroup({
    naturaleza: new FormControl<Naturaleza>('NATURAL', { nonNullable: true }),
    tipoIdentificacionId: new FormControl<number | null>(null, {
      validators: [Validators.required, (c) => this.validarTipoParaNaturaleza(c)],
    }),
    numeroDocumento: new FormControl('', {
      nonNullable: true,
      validators: [
        textoRecortado({ obligatorio: true, max: LIMITES.numeroDocumento, patron: PATRON_DOCUMENTO }),
        (c) => this.validarNit(c),
      ],
    }),
    correo: texto(LIMITES.correo, false, correoValido),
    direccion: texto(LIMITES.direccion),
    telefono: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES.telefono, patron: PATRON_TELEFONO })],
    }),
    celular: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES.celular, patron: PATRON_TELEFONO })],
    }),
    natural: new FormGroup({
      nombres: texto(LIMITES.nombres, true),
      apellidos: texto(LIMITES.apellidos, true),
      fechaNacimiento: new FormControl('', { nonNullable: true, validators: [fechaPasada] }),
      ciudadNacimiento: texto(LIMITES.ciudadNacimiento),
      fechaExpedicion: new FormControl('', {
        nonNullable: true,
        validators: [fechaNoFutura, expedicionDespuesDeNacimiento],
      }),
      lugarExpedicion: texto(LIMITES.lugarExpedicion),
      profesion: texto(LIMITES.profesion),
      tarjetaProfesional: texto(LIMITES.tarjetaProfesional),
      entidadTarjeta: texto(LIMITES.entidadTarjeta),
      correoInstitucional: texto(LIMITES.correoInstitucional, false, correoValido),
    }),
    juridica: new FormGroup({
      razonSocial: texto(LIMITES.razonSocial, true),
      esConsorcioUnionTemporal: new FormControl(false, { nonNullable: true }),
      representanteLegal: new FormControl<PersonaElegida | null>(null),
    }),
  });

  private readonly c = this.formulario.controls;
  private readonly n = this.c.natural.controls;
  private readonly j = this.c.juridica.controls;

  /** Campos de texto y fecha, en el orden en que se pintan. */
  protected readonly campos = {
    numeroDocumento: {
      campo: 'numeroDocumento',
      etiqueta: 'Número de documento',
      control: this.c.numeroDocumento,
      obligatorio: true,
      mayusculas: true,
      columna: 'col-sm-8 col-md-6 col-lg-4',
    },
    nombres: { campo: 'nombres', etiqueta: 'Nombres', control: this.n.nombres, obligatorio: true, autocomplete: 'off', columna: 'col-md-6' },
    apellidos: { campo: 'apellidos', etiqueta: 'Apellidos', control: this.n.apellidos, obligatorio: true, columna: 'col-md-6' },
    razonSocial: { campo: 'razonSocial', etiqueta: 'Razón social', control: this.j.razonSocial, obligatorio: true, columna: 'col-12' },
    fechaNacimiento: { campo: 'fechaNacimiento', etiqueta: 'Fecha de nacimiento', control: this.n.fechaNacimiento, tipo: 'date', columna: 'col-sm-8 col-md-4' },
    ciudadNacimiento: { campo: 'ciudadNacimiento', etiqueta: 'Ciudad de nacimiento', control: this.n.ciudadNacimiento, columna: 'col-md-6' },
    fechaExpedicion: { campo: 'fechaExpedicion', etiqueta: 'Fecha de expedición del documento', control: this.n.fechaExpedicion, tipo: 'date', columna: 'col-md-6' },
    lugarExpedicion: { campo: 'lugarExpedicion', etiqueta: 'Lugar de expedición', control: this.n.lugarExpedicion, columna: 'col-md-6' },
    profesion: { campo: 'profesion', etiqueta: 'Profesión', control: this.n.profesion, columna: 'col-md-6' },
    tarjetaProfesional: { campo: 'tarjetaProfesional', etiqueta: 'Tarjeta profesional', control: this.n.tarjetaProfesional, columna: 'col-md-6' },
    entidadTarjeta: {
      campo: 'entidadTarjeta',
      etiqueta: 'Entidad que expide la tarjeta',
      control: this.n.entidadTarjeta,
      ayuda: 'Ej.: Consejo Superior de la Judicatura, COPNIA.',
      columna: 'col-12',
    },
    correo: { campo: 'correo', etiqueta: 'Correo', control: this.c.correo, tipo: 'email', columna: 'col-md-6' },
    correoInstitucional: {
      campo: 'correoInstitucional',
      etiqueta: 'Correo institucional',
      control: this.n.correoInstitucional,
      tipo: 'email',
      columna: 'col-md-6',
    },
    telefono: { campo: 'telefono', etiqueta: 'Teléfono', control: this.c.telefono, tipo: 'tel', columna: 'col-sm-6 col-md-3' },
    celular: { campo: 'celular', etiqueta: 'Celular', control: this.c.celular, tipo: 'tel', columna: 'col-sm-6 col-md-3' },
    direccion: { campo: 'direccion', etiqueta: 'Dirección', control: this.c.direccion, columna: 'col-md-6' },
  } satisfies Record<string, DefinicionCampo>;

  /** Valores del formulario como señal (incluidos los deshabilitados). */
  protected readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  /** Crear: ADMIN y ABOGADO. Editar: solo ADMIN. Los demás ven el formulario de solo lectura. */
  protected readonly puedeGuardar = computed(() =>
    this.esEdicion() ? this.usuario.esAdmin() : this.usuario.puedeCrearProyectosYTerceros(),
  );
  protected readonly tercero = signal<Tercero | null>(null);
  protected readonly tipos = signal<CatalogoItem[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  /** Se incrementa al enviar para que la plantilla vuelva a leer los errores de los controles. */
  private readonly intentos = signal(0);

  protected readonly naturaleza = computed(() => this.valores().naturaleza);

  /** Tipos activos (más el actual, aunque se haya inactivado). Persona natural no admite NIT. */
  protected readonly opcionesTipo = computed(() => {
    const actual = this.tercero()?.tipoIdentificacionId;
    const natural = this.naturaleza() === 'NATURAL';
    return this.tipos()
      .filter((t) => t.activo || t.id === actual)
      .filter((t) => !(natural && t.codigo === CODIGO_NIT && t.id !== actual))
      .map((t) => ({ id: t.id, etiqueta: t.activo ? t.etiqueta : `${t.etiqueta} (inactivo)` }));
  });

  protected readonly esNit = computed(() => this.esTipoNit(this.valores().tipoIdentificacionId));

  /** DV calculado mientras se escribe el NIT (el que se guarda lo calcula el backend). */
  protected readonly dv = computed(() => {
    if (!this.esNit()) {
      return null;
    }
    const dv = calcularDv(this.valores().numeroDocumento);
    return dv === null ? '' : String(dv);
  });

  protected readonly edad = computed(() => {
    const edad = calcularEdad(this.valores().natural.fechaNacimiento || null);
    return edad === null ? '' : `${edad} ${edad === 1 ? 'año' : 'años'}`;
  });

  constructor() {
    // Si cambia el tipo, el número se vuelve a validar (el NIT tiene su propio formato).
    this.c.tipoIdentificacionId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.c.numeroDocumento.updateValueAndValidity({ emitEvent: false }));
    this.n.fechaNacimiento.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.n.fechaExpedicion.updateValueAndValidity({ emitEvent: false }));
    this.c.naturaleza.valueChanges.pipe(takeUntilDestroyed()).subscribe((naturaleza) => {
      this.aplicarNaturaleza(naturaleza);
      this.proponerTipo(naturaleza);
    });
    this.aplicarNaturaleza('NATURAL');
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
        mensaje: 'La dirección no corresponde a un tercero. Vuelva al listado y elíjalo de nuevo.',
      });
      return;
    }
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({
      tipos: this.catalogos.listarItems(TIPO_IDENTIFICACION),
      tercero: id === null ? of(null) : this.servicio.consultar(id),
    }).subscribe({
      next: ({ tipos, tercero }) => {
        this.tipos.set(tipos);
        if (tercero) {
          this.llenar(tercero);
        } else {
          this.proponerTipo('NATURAL');
        }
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

  /** Mensaje de error del campo, o null. Primero el del servidor; luego los de los validadores. */
  protected mensajeError(campo: Campo): string | null {
    this.intentos();
    const control = this.control(campo);
    if (control.disabled || control.valid || !control.touched) {
      return null;
    }
    const errores = control.errors ?? {};
    if (errores['servidor']) return errores['servidor'] as string;
    if (errores['required']) return MENSAJES_OBLIGATORIO[campo] ?? 'Este campo es obligatorio.';
    if (errores['maxlength']) {
      return `Admite máximo ${(errores['maxlength'] as { requiredLength: number }).requiredLength} caracteres. Acórtelo para continuar.`;
    }
    if (errores['nitNatural']) {
      return 'Una persona natural no puede tener NIT. Elija cédula, RUT u otro documento de persona.';
    }
    if (errores['nit']) {
      return 'El NIT lleva solo dígitos (máximo 15) y sin el dígito de verificación, por ejemplo 900123456.';
    }
    if (errores['email']) return 'Escriba un correo válido, por ejemplo nombre@unicauca.edu.co.';
    if (errores['futura']) {
      return campo === 'fechaNacimiento'
        ? 'La fecha de nacimiento debe ser anterior a hoy.'
        : 'La fecha de expedición no puede ser posterior a hoy.';
    }
    if (errores['antesDeNacimiento']) {
      return 'La fecha de expedición no puede ser anterior a la fecha de nacimiento. Revise las dos fechas.';
    }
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

    const id = this.idNumerico();
    const v = this.formulario.getRawValue();
    const comunes = {
      tipoIdentificacionId: v.tipoIdentificacionId!,
      numeroDocumento: v.numeroDocumento.trim().toUpperCase(),
      correo: textoONulo(v.correo),
      direccion: textoONulo(v.direccion),
      telefono: textoONulo(v.telefono),
      celular: textoONulo(v.celular),
    };
    let solicitud: Observable<Tercero>;
    if (v.naturaleza === 'NATURAL') {
      const peticion: PersonaNaturalPeticion = {
        ...comunes,
        nombres: v.natural.nombres.trim(),
        apellidos: v.natural.apellidos.trim(),
        fechaNacimiento: v.natural.fechaNacimiento || null,
        ciudadNacimiento: textoONulo(v.natural.ciudadNacimiento),
        fechaExpedicion: v.natural.fechaExpedicion || null,
        lugarExpedicion: textoONulo(v.natural.lugarExpedicion),
        profesion: textoONulo(v.natural.profesion),
        tarjetaProfesional: textoONulo(v.natural.tarjetaProfesional),
        entidadTarjeta: textoONulo(v.natural.entidadTarjeta),
        correoInstitucional: textoONulo(v.natural.correoInstitucional),
      };
      solicitud = id === null ? this.servicio.crearNatural(peticion) : this.servicio.actualizarNatural(id, peticion);
    } else {
      const peticion: PersonaJuridicaPeticion = {
        ...comunes,
        razonSocial: v.juridica.razonSocial.trim(),
        representanteLegalId: v.juridica.representanteLegal?.id ?? null,
        esConsorcioUnionTemporal: v.juridica.esConsorcioUnionTemporal,
      };
      solicitud = id === null ? this.servicio.crearJuridica(peticion) : this.servicio.actualizarJuridica(id, peticion);
    }

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado: Tercero) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          id === null ? 'Tercero creado' : 'Cambios guardados',
          id === null
            ? `Se registró a ${guardado.nombreCompleto}.`
            : `Se actualizaron los datos de ${guardado.nombreCompleto}.`,
        );
        void this.router.navigate(['/terceros']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        if (!this.asignarErrorDeCampo(respuesta)) {
          this.notificaciones.error('No se pudo guardar el tercero', respuesta.mensaje);
        }
      },
    });
  }

  private llenar(tercero: Tercero): void {
    this.tercero.set(tercero);
    this.c.naturaleza.setValue(tercero.naturaleza, { emitEvent: false });
    this.c.naturaleza.disable({ emitEvent: false });
    this.aplicarNaturaleza(tercero.naturaleza);
    this.formulario.patchValue({
      tipoIdentificacionId: tercero.tipoIdentificacionId,
      numeroDocumento: tercero.numeroDocumento,
      correo: tercero.correo ?? '',
      direccion: tercero.direccion ?? '',
      telefono: tercero.telefono ?? '',
      celular: tercero.celular ?? '',
    });
    if (tercero.naturaleza === 'NATURAL') {
      this.c.natural.patchValue({
        nombres: tercero.nombres,
        apellidos: tercero.apellidos,
        fechaNacimiento: tercero.fechaNacimiento ?? '',
        ciudadNacimiento: tercero.ciudadNacimiento ?? '',
        fechaExpedicion: tercero.fechaExpedicion ?? '',
        lugarExpedicion: tercero.lugarExpedicion ?? '',
        profesion: tercero.profesion ?? '',
        tarjetaProfesional: tercero.tarjetaProfesional ?? '',
        entidadTarjeta: tercero.entidadTarjeta ?? '',
        correoInstitucional: tercero.correoInstitucional ?? '',
      });
    } else {
      this.c.juridica.patchValue({
        razonSocial: tercero.razonSocial,
        esConsorcioUnionTemporal: tercero.esConsorcioUnionTemporal,
        representanteLegal:
          tercero.representanteLegalId === null
            ? null
            : {
                id: tercero.representanteLegalId,
                nombre: tercero.representanteLegalNombre ?? '',
                documento: tercero.representanteLegalDocumento ?? '',
              },
      });
    }
  }

  /** Solo el subgrupo de la naturaleza elegida cuenta para validar y enviar. */
  private aplicarNaturaleza(naturaleza: Naturaleza): void {
    const [activo, inactivo] =
      naturaleza === 'NATURAL' ? [this.c.natural, this.c.juridica] : [this.c.juridica, this.c.natural];
    activo.enable({ emitEvent: false });
    inactivo.disable({ emitEvent: false });
    this.c.tipoIdentificacionId.updateValueAndValidity();
  }

  /** Al crear, propone cédula para persona natural y NIT para jurídica. */
  private proponerTipo(naturaleza: Naturaleza): void {
    const codigo = naturaleza === 'NATURAL' ? CODIGO_CEDULA : CODIGO_NIT;
    const tipo = this.tipos().find((t) => t.codigo === codigo && t.activo);
    this.c.tipoIdentificacionId.setValue(tipo?.id ?? null);
  }

  private esTipoNit(id: number | null): boolean {
    return id !== null && this.tipos().some((t) => t.id === id && t.codigo === CODIGO_NIT);
  }

  private validarTipoParaNaturaleza(control: AbstractControl<number | null>): ValidationErrors | null {
    return this.c?.naturaleza.value === 'NATURAL' && this.esTipoNit(control.value) ? { nitNatural: true } : null;
  }

  private validarNit(control: AbstractControl<string>): ValidationErrors | null {
    const valor = (control.value ?? '').trim();
    if (valor === '' || !this.c || !this.esTipoNit(this.c.tipoIdentificacionId.value)) {
      return null;
    }
    return PATRON_NIT.test(valor) ? null : { nit: true };
  }

  private control(campo: Campo): AbstractControl {
    const { natural, juridica, ...comunes } = this.formulario.controls;
    return (
      (comunes as Record<string, AbstractControl>)[campo] ??
      (natural.controls as Record<string, AbstractControl>)[campo] ??
      (juridica.controls as Record<string, AbstractControl>)[campo]
    );
  }

  /**
   * Lleva el error del backend al campo que corresponde: validación (`errores`), documento repetido
   * (409) o reglas del servicio (400) que nombran un campo. Devuelve si lo asignó.
   */
  private asignarErrorDeCampo(error: ErrorRespuesta): boolean {
    let asignado = false;
    for (const [campoBackend, mensaje] of Object.entries(error.errores ?? {})) {
      const control = this.control(CAMPO_DEL_BACKEND[campoBackend] ?? (campoBackend as Campo));
      if (control?.enabled) {
        control.setErrors({ servidor: mensaje });
        asignado = true;
      }
    }
    if (!asignado) {
      const campo = this.campoDelMensaje(error);
      if (campo) {
        this.control(campo).setErrors({ servidor: error.mensaje });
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
    if (error.codigoHttp === 409) return 'numeroDocumento';
    if (error.codigoHttp !== 400) return null;
    const mensaje = error.mensaje.toLowerCase();
    if (mensaje.includes('tipo de documento nit') || mensaje.includes('tipo de identificaci')) {
      return 'tipoIdentificacionId';
    }
    if (mensaje.includes('el nit debe')) return 'numeroDocumento';
    if (mensaje.includes('fecha de expedici')) return 'fechaExpedicion';
    if (mensaje.includes('representante legal')) return 'representanteLegal';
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
