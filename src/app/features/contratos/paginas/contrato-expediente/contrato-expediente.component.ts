import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormControl, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Modal } from 'bootstrap';
import { Observable, concatMap, forkJoin, tap } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ContratoSuspendidoService } from '@core/eventos/contrato-suspendido.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { Abogado, nombreCompleto } from '@features/abogados/modelos/abogado';
import { AbogadoService } from '@features/abogados/servicios/abogado.service';
import { CatalogoItem } from '@features/maestros/catalogos/modelos/catalogo';
import { CatalogoService } from '@features/maestros/catalogos/servicios/catalogo.service';
import { ClaseContrato } from '@features/maestros/clases-contrato/modelos/clase-contrato';
import { ClaseContratoService } from '@features/maestros/clases-contrato/servicios/clase-contrato.service';
import { Dependencia } from '@features/maestros/dependencias/modelos/dependencia';
import { DependenciaService } from '@features/maestros/dependencias/servicios/dependencia.service';
import { OrdenadorGasto, cubreFecha } from '@features/maestros/ordenadores-gasto/modelos/ordenador-gasto';
import { OrdenadorGastoService } from '@features/maestros/ordenadores-gasto/servicios/ordenador-gasto.service';
import { hoyIso } from '@features/terceros/modelos/tercero';
import { SelectorBusquedaComponent } from '@shared/componentes/selector-busqueda/selector-busqueda.component';
import { formatearFecha, formatearPesos, formatearPorcentaje } from '@shared/utilidades/formato';
import { textoRecortado } from '@shared/utilidades/validadores';

import { AvisoSuspensionComponent } from '../../componentes/aviso-suspension/aviso-suspension.component';
import { BotonObservacionesComponent } from '../../componentes/observaciones/boton-observaciones.component';
import { ObservacionesContratoEstado } from '../../componentes/observaciones/observaciones-contrato.estado';
import { PanelObservacionesComponent } from '../../componentes/observaciones/panel-observaciones.component';
import { ResumenContratoComponent } from '../../componentes/resumen-contrato/resumen-contrato.component';
import { SeccionAdicionesComponent } from '../../componentes/seccion-adiciones/seccion-adiciones.component';
import { SeccionDocumentosPresupuestalesComponent } from '../../componentes/seccion-documentos-presupuestales/seccion-documentos-presupuestales.component';
import { SeccionPolizasComponent } from '../../componentes/seccion-polizas/seccion-polizas.component';
import { SeccionSeguimientoComponent } from '../../componentes/seccion-seguimiento/seccion-seguimiento.component';
import { SeccionSuspensionesComponent } from '../../componentes/seccion-suspensiones/seccion-suspensiones.component';
import { SeccionUnspscComponent } from '../../componentes/seccion-unspsc/seccion-unspsc.component';
import {
  ANTICIPO_NO_PACTADO,
  CodigoUnspsc,
  Contrato,
  DocumentoPresupuestal,
  ETIQUETAS_ESTADO,
  ETIQUETAS_NATURALEZA_GASTO,
  LIMITES_CONTRATO,
  Modificacion,
  NOTA_NUMERO_HEREDADO,
  NaturalezaGasto,
  OBJETO_MAXIMO_SIRECI,
  Poliza,
  RolSeguimiento,
  Seguimiento,
  claseEstado,
  clasesDeLaSerie,
  esSerieDeConvenio,
  numeroPrincipal,
  porcentajeAnticipo,
  rolesAdmitidos,
  seReportaEnF54,
  terminacionPactadaSugerida,
  valorInicial,
} from '../../modelos/contrato';
import {
  CampoFormulario,
  ContextoReglas,
  ErroresReglas,
  ValoresContrato,
  aCierre,
  aPeticion,
  campoDeClave,
  campoDeMensaje,
  camposFaltantesDeMensaje,
  crearFormularioContrato,
  evaluarReglas,
  faltantesSuscripcion,
  valoresDesdeContrato,
} from '../../modelos/formulario-contrato';
import { Suspension, admiteSuspensiones, motivoSinSuspensiones } from '../../modelos/suspension';
import { BuscadoresContratoService } from '../../servicios/buscadores-contrato.service';
import { ContratoService } from '../../servicios/contrato.service';
import { ObservacionService } from '../../servicios/observacion.service';
import { SuspensionService } from '../../servicios/suspension.service';
import { ConCambiosSinGuardar } from '../../guardias/cambios-sin-guardar.guard';

/** Secciones del expediente, en el orden del ciclo de vida, con sus campos observables. */
interface Seccion {
  id: string;
  titulo: string;
  campos: readonly string[];
  /** Controles que deben estar llenos para marcar la sección como completa (los que exige la suscripción; en fechas, las del ciclo de vida). */
  requisitos: readonly CampoFormulario[];
  /** Controles de la sección (para marcarla con error tras intentar guardar). */
  controles: readonly CampoFormulario[];
  /** Solo muestra valores calculados: no tiene nada que llenar, el índice no la marca como pendiente. */
  soloConsulta?: true;
  /** Lista que puede quedar vacía (pólizas, adiciones): el índice no la marca como pendiente. */
  opcional?: true;
}

export const SECCIONES: readonly Seccion[] = [
  {
    id: 'generales',
    titulo: 'Datos generales',
    campos: ['TIPO_CONTRATO', 'RESPONSABLE', 'CLASE_CONTRATO', 'OTRA_CLASE', 'OBJETO', 'UNSPSC'],
    requisitos: ['claseContratoId'],
    controles: ['responsableId', 'claseContratoId', 'otraClase', 'objeto'],
  },
  {
    id: 'contratista',
    titulo: 'Contratista y ordenador',
    campos: ['CONTRATISTA', 'ORDENADOR_GASTO'],
    requisitos: ['contratista', 'ordenadorGastoId'],
    controles: ['contratista', 'ordenadorGastoId'],
  },
  {
    id: 'valores',
    titulo: 'Valores y plazo',
    campos: ['VALOR_SIN_IVA', 'IVA', 'PLAZO_DIAS', 'NUMERO_PAGOS'],
    requisitos: ['valorSinIva', 'iva', 'plazoDias'],
    controles: ['valorSinIva', 'iva', 'plazoDias', 'numeroPagos'],
  },
  {
    id: 'presupuesto',
    titulo: 'Presupuesto',
    campos: [
      'RUBRO',
      'PROYECTO',
      'PAA',
      'FUENTE_FINANCIACION',
      'RECURSOS_DE_CONVENIO',
      'ENTIDAD_FINANCIADORA',
      'DEPENDENCIA_SOLICITANTE',
      'NATURALEZA_GASTO',
      'TIPO_ANTICIPO',
      'VALOR_ANTICIPO',
      'CDP',
      'RP',
    ],
    requisitos: ['rubro', 'fuenteFinanciacionId', 'tipoAnticipoId', 'dependenciaSolicitanteId'],
    controles: [
      'rubro',
      'proyecto',
      'paa',
      'fuenteFinanciacionId',
      'recursosDeConvenio',
      'entidadFinanciadora',
      'dependenciaSolicitanteId',
      'naturalezaGasto',
      'tipoAnticipoId',
      'valorAnticipo',
    ],
  },
  {
    id: 'seguimiento',
    titulo: 'Supervisión',
    campos: ['TIPO_SEGUIMIENTO', 'SUPERVISOR', 'INTERVENTOR'],
    requisitos: ['tipoSeguimientoId'],
    controles: ['tipoSeguimientoId'],
  },
  { id: 'polizas', titulo: 'Pólizas (garantías)', campos: ['POLIZAS'], requisitos: [], controles: [], opcional: true },
  {
    id: 'fechas',
    titulo: 'Fechas y cierre',
    campos: [
      'FECHA_SUSCRIPCION',
      'FECHA_INICIO',
      'FECHA_TERMINACION_PACTADA',
      'FECHA_TERMINACION',
      'FECHA_ACTA_FINAL',
      'FECHA_CERTIFICACION_PAGO',
    ],
    // Completa cuando el ciclo de vida llega a liquidado; ni la terminación pactada ni la
    // certificación de pago lo deciden.
    requisitos: ['fechaSuscripcion', 'fechaInicio', 'fechaTerminacion', 'fechaActaFinal'],
    controles: [
      'fechaSuscripcion',
      'fechaInicio',
      'fechaTerminacionPactada',
      'fechaTerminacion',
      'fechaActaFinal',
      'fechaCertificacionPago',
    ],
  },
  { id: 'adiciones', titulo: 'Adiciones (otrosíes)', campos: ['MODIFICACIONES'], requisitos: [], controles: [], opcional: true },
  { id: 'suspensiones', titulo: 'Suspensiones', campos: [], requisitos: [], controles: [], opcional: true },
  { id: 'resumen', titulo: 'Resumen calculado', campos: [], requisitos: [], controles: [], soloConsulta: true },
];

interface Opcion {
  id: number;
  etiqueta: string;
}

/** Lista de un selector: los activos más el valor guardado aunque se haya inactivado después. */
function opcionesActivas<T extends { id: number; activo: boolean }>(
  lista: T[],
  actual: number | null,
  etiqueta: (item: T) => string,
): Opcion[] {
  return lista
    .filter((item) => item.activo || item.id === actual)
    .map((item) => ({ id: item.id, etiqueta: etiqueta(item) + (item.activo ? '' : ' (inactivo)') }));
}

interface Listas {
  abogados: Abogado[];
  clases: ClaseContrato[];
  tiposSeguimiento: CatalogoItem[];
  fuentes: CatalogoItem[];
  tiposAnticipo: CatalogoItem[];
  dependencias: Dependencia[];
  ordenadores: OrdenadorGasto[];
  tiposAdicion: CatalogoItem[];
  aseguradoras: CatalogoItem[];
}

const LISTAS_VACIAS: Listas = {
  abogados: [],
  clases: [],
  tiposSeguimiento: [],
  fuentes: [],
  tiposAnticipo: [],
  dependencias: [],
  ordenadores: [],
  tiposAdicion: [],
  aseguradoras: [],
};

/**
 * Expediente del contrato (opción A), compartido por el administrador y el abogado: una página por
 * secciones con índice fijo, un solo «Guardar contrato» en una barra fija abajo y observaciones en
 * cada campo. Los códigos UNSPSC, los CDP y RP, los supervisores e interventores, las pólizas y las
 * adiciones (otrosíes) se guardan aparte, al momento.
 *
 * Lo que cambia por rol (el backend lo vuelve a validar y responde 403):
 * - ADMIN: además registra el cierre (acta final y certificación de pago), anula el número con
 *   motivo, reasigna el abogado responsable y agrega y resuelve observaciones.
 * - ABOGADO: edita los datos de sus contratos hasta la fecha de terminación; ve el cierre, el
 *   responsable y las observaciones en solo lectura.
 *
 * Con el contrato SUSPENDIDO (una suspensión cubre la fecha de hoy) todo queda de solo lectura salvo
 * las adiciones (otrosíes), las suspensiones y las observaciones; el backend responde 409 `GC-0013`
 * a lo demás. Si llega ese 409 (la suspensión empezó con la pantalla abierta), el contrato se recarga.
 */
@Component({
  selector: 'app-contrato-expediente',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    SelectorBusquedaComponent,
    BotonObservacionesComponent,
    PanelObservacionesComponent,
    SeccionSeguimientoComponent,
    SeccionAdicionesComponent,
    SeccionDocumentosPresupuestalesComponent,
    SeccionUnspscComponent,
    SeccionPolizasComponent,
    SeccionSuspensionesComponent,
    AvisoSuspensionComponent,
    ResumenContratoComponent,
  ],
  providers: [ObservacionesContratoEstado],
  templateUrl: './contrato-expediente.component.html',
  styleUrl: './contrato-expediente.component.scss',
})
export class ContratoExpedienteComponent implements OnInit, ConCambiosSinGuardar {
  /** Id del contrato, de la ruta. */
  readonly id = input.required<string>();

  private readonly servicio = inject(ContratoService);
  private readonly observaciones = inject(ObservacionService);
  private readonly abogadosServicio = inject(AbogadoService);
  private readonly clasesServicio = inject(ClaseContratoService);
  private readonly catalogos = inject(CatalogoService);
  private readonly dependenciasServicio = inject(DependenciaService);
  private readonly ordenadoresServicio = inject(OrdenadorGastoService);
  private readonly suspensionesServicio = inject(SuspensionService);
  private readonly usuarioActual = inject(UsuarioActualService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly estadoObservaciones = inject(ObservacionesContratoEstado);
  protected readonly buscadores = inject(BuscadoresContratoService);
  /** ADMIN: cierre, anulación, responsable y observaciones. El abogado los ve en solo lectura. */
  protected readonly esAdmin = this.usuarioActual.esAdmin;

  protected readonly secciones = SECCIONES;
  protected readonly limites = LIMITES_CONTRATO;
  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly etiquetasNaturaleza = ETIQUETAS_NATURALEZA_GASTO;
  protected readonly naturalezas = Object.keys(ETIQUETAS_NATURALEZA_GASTO) as NaturalezaGasto[];
  protected readonly claseEstado = claseEstado;
  protected readonly numeroPrincipal = numeroPrincipal;
  protected readonly notaNumeroHeredado = NOTA_NUMERO_HEREDADO;
  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearPesos = formatearPesos;
  protected readonly formatearPorcentaje = formatearPorcentaje;

  protected readonly formulario = crearFormularioContrato();
  protected readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [textoRecortado({ obligatorio: true, max: LIMITES_CONTRATO.motivo }), Validators.required],
  });

  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly contrato = signal<Contrato | null>(null);
  protected readonly listas = signal<Listas>(LISTAS_VACIAS);
  protected readonly seguimientos = signal<Seguimiento[]>([]);
  protected readonly modificaciones = signal<Modificacion[]>([]);
  protected readonly cdps = signal<DocumentoPresupuestal[]>([]);
  protected readonly rps = signal<DocumentoPresupuestal[]>([]);
  protected readonly codigosUnspsc = signal<CodigoUnspsc[]>([]);
  protected readonly polizas = signal<Poliza[]>([]);
  protected readonly suspensiones = signal<Suspension[]>([]);
  /** Valores del formulario como señal (se actualiza tras cada ajuste de campos dependientes). */
  protected readonly valores = signal<ValoresContrato>(this.formulario.getRawValue());
  /**
   * Terminación pactada sugerida con lo escrito: inicio + plazo total (plazo + días de las adiciones)
   * en meses comerciales de 30 días. Solo es una ayuda: el dato oficial es el que escribe el abogado.
   */
  protected readonly pactadaSugerida = computed(() => {
    const v = this.valores();
    const plazo = v.plazoDias === null ? null : Number(v.plazoDias) + (this.contrato()?.resumen?.adicionesDias ?? 0);
    return terminacionPactadaSugerida(v.fechaInicio || null, plazo);
  });
  protected readonly guardando = signal(false);
  protected readonly intentos = signal(0);
  protected readonly errorGeneral = signal<string | null>(null);
  /** Errores del backend que no son de un control (supervisor o interventor faltante). */
  protected readonly errorSeguimientoServidor = signal<string | null>(null);
  protected readonly seccionActiva = signal('generales');
  protected readonly anulando = signal(false);
  protected readonly intentoAnular = signal(false);
  protected readonly errorAnular = signal<string | null>(null);

  private readonly modalAnular = viewChild<ElementRef<HTMLElement>>('modalAnular');
  private readonly seccionSeguimiento = viewChild(SeccionSeguimientoComponent);
  private modal?: Modal;
  /** El modal se está cerrando (Bootstrap anima el cierre). */
  private modalCerrando = false;

  // ------------------------------------------------------------------ derivados

  protected readonly anulado = computed(() => this.contrato()?.estado === 'ANULADO');
  /** Una suspensión cubre la fecha de hoy: solo admite otrosíes, suspensiones y observaciones. */
  protected readonly suspendido = computed(() => this.contrato()?.estado === 'SUSPENDIDO');
  /** Ni el formulario ni el detalle (CDP, RP, UNSPSC, supervisión, pólizas) admiten cambios. */
  protected readonly soloLectura = computed(() => this.anulado() || this.suspendido());
  /** ADMIN y el abogado responsable registran suspensiones (el backend responde 403 a los demás). */
  private readonly escribeSuspensiones = computed(() => {
    const c = this.contrato();
    const usuario = this.usuarioActual.usuario();
    return !!c && (this.esAdmin() || (usuario?.rol === 'ABOGADO' && usuario.abogadoId === c.responsableId));
  });
  /** Puede registrar, corregir y borrar suspensiones: en ejecución o suspendido, y con permiso. */
  protected readonly editaSuspensiones = computed(() => {
    const c = this.contrato();
    return !!c && this.escribeSuspensiones() && admiteSuspensiones(c, hoyIso());
  });
  /** Por qué la sección de suspensiones es de solo consulta (null si se puede escribir). */
  protected readonly motivoSuspensionesSoloLectura = computed(() => {
    const c = this.contrato();
    if (!c || this.editaSuspensiones()) {
      return null;
    }
    if (!this.escribeSuspensiones()) {
      return 'Las suspensiones las registran el administrador y el abogado responsable del contrato.';
    }
    return c.estado === 'ANULADO' ? null : motivoSinSuspensiones(c, hoyIso());
  });
  protected readonly enTramite = computed(() => this.contrato()?.estado === 'EN_TRAMITE');
  protected readonly esConvenio = computed(() => esSerieDeConvenio(this.contrato()?.serieCodigo ?? ''));
  /** Convenios y contratos interadministrativos: se reportan en el F5.4. */
  protected readonly vaAlF54 = computed(() => seReportaEnF54(this.contrato()?.serieCodigo ?? ''));
  protected readonly objetoMaximoSireci = OBJETO_MAXIMO_SIRECI;

  protected readonly abogados = computed(() =>
    opcionesActivas(this.listas().abogados, this.contrato()?.responsableId ?? null, (a) => nombreCompleto(a)),
  );
  protected readonly clases = computed(() => {
    return opcionesActivas(
      clasesDeLaSerie(this.contrato()?.serieCodigo ?? '', this.listas().clases),
      this.contrato()?.claseContratoId ?? null,
      (c) => c.etiqueta,
    );
  });
  protected readonly tiposSeguimiento = computed(() =>
    opcionesActivas(this.listas().tiposSeguimiento, this.contrato()?.tipoSeguimientoId ?? null, (i) => i.etiqueta),
  );
  protected readonly fuentes = computed(() =>
    opcionesActivas(this.listas().fuentes, this.contrato()?.presupuesto.fuenteFinanciacionId ?? null, (i) => i.etiqueta),
  );
  protected readonly tiposAnticipo = computed(() =>
    opcionesActivas(this.listas().tiposAnticipo, this.contrato()?.presupuesto.tipoAnticipoId ?? null, (i) => i.etiqueta),
  );
  protected readonly dependencias = computed(() =>
    opcionesActivas(
      this.listas().dependencias,
      this.contrato()?.presupuesto.dependenciaSolicitanteId ?? null,
      (d) => d.nombre,
    ),
  );
  /** Con fecha de suscripción, solo los periodos que la cubren; sin ella, los activos. */
  protected readonly ordenadores = computed<Opcion[]>(() => {
    const suscripcion = this.valores().fechaSuscripcion;
    const actual = this.contrato()?.ordenadorGastoId ?? null;
    return this.listas()
      .ordenadores.filter((o) => (suscripcion ? cubreFecha(o, suscripcion) : o.activo) || o.id === actual)
      .map((o) => ({ id: o.id, etiqueta: `${o.nombre} — ${o.cargo}${o.esDelegado ? ' (delegado)' : ''}` }));
  });
  protected readonly ordenadorElegido = computed(
    () => this.listas().ordenadores.find((o) => o.id === Number(this.valores().ordenadorGastoId)) ?? null,
  );

  protected readonly esOtros = computed(
    () => this.listas().clases.find((c) => c.id === Number(this.valores().claseContratoId))?.esOtros ?? false,
  );
  protected readonly codigoAnticipo = computed(() => this.codigoItem(this.listas().tiposAnticipo, this.valores().tipoAnticipoId));
  protected readonly valorInicial = computed(() => valorInicial(this.valores().valorSinIva, this.valores().iva));
  protected readonly porcentajeAnticipo = computed(() => porcentajeAnticipo(this.valores().valorAnticipo, this.valorInicial()));

  /** Código del tipo de seguimiento guardado (los supervisores se registran contra lo guardado). */
  protected readonly tipoSeguimientoGuardado = computed(() =>
    this.codigoItem(this.listas().tiposSeguimiento, this.contrato()?.tipoSeguimientoId ?? null),
  );
  /** Código del tipo de seguimiento elegido en el formulario (guardado o no). */
  protected readonly tipoSeguimientoFormulario = computed(() =>
    this.codigoItem(this.listas().tiposSeguimiento, this.valores().tipoSeguimientoId),
  );
  protected readonly tipoSeguimientoSinGuardar = computed(
    () => (this.valores().tipoSeguimientoId ?? null) !== (this.contrato()?.tipoSeguimientoId ?? null),
  );
  /** Roles que exige el tipo de seguimiento del formulario y aún no tienen periodo. */
  private readonly rolesFaltantes = computed<RolSeguimiento[]>(() => {
    const codigo = this.codigoItem(this.listas().tiposSeguimiento, this.valores().tipoSeguimientoId);
    return rolesAdmitidos(codigo).filter((rol) => !this.seguimientos().some((s) => s.rol === rol));
  });

  private readonly contexto: ContextoReglas = {
    anio: 0,
    esOtros: (id) => this.listas().clases.find((c) => c.id === Number(id))?.esOtros ?? false,
    codigoAnticipo: (id) => this.codigoItem(this.listas().tiposAnticipo, id),
    rolesFaltantes: () => this.rolesFaltantes(),
    faltaCdp: () => this.cdps().length === 0,
    faltaRp: () => this.rps().length === 0,
    faltaUnspsc: () => this.codigosUnspsc().length === 0,
    pagosRegistrados: () => this.contrato()?.resumen?.pagosRegistrados ?? 0,
  };

  protected readonly reglas = computed<ErroresReglas>(() =>
    evaluarReglas(this.valores(), { ...this.contexto, anio: this.contrato()?.anio ?? 0 }),
  );
  protected readonly faltantes = computed(() =>
    faltantesSuscripcion(this.valores(), this.rolesFaltantes(), {
      cdp: this.cdps().length === 0,
      unspsc: this.codigosUnspsc().length === 0,
    }),
  );

  /** Pendientes de observaciones y estado de cada sección para el índice. */
  protected readonly estadoSecciones = computed(() => {
    const v = this.valores();
    const intentado = this.intentos() > 0;
    const reglas = this.reglas();
    this.estadoObservaciones.conteo();
    return Object.fromEntries(
      SECCIONES.map((s) => {
        const conError =
          intentado &&
          (s.controles.some((c) => this.formulario.controls[c].invalid || reglas[c]) ||
            (s.id === 'seguimiento' && !!reglas.seguimiento));
        const completa = s.opcional
          ? this.listaOpcional(s.id).length > 0
          : s.requisitos.length > 0 &&
          s.requisitos.every((c) => v[c] !== null && v[c] !== '') &&
          (s.id !== 'seguimiento' || this.rolesFaltantes().length === 0) &&
          // Listas obligatorias: CDP y código UNSPSC (la suscripción), RP (el inicio).
          (s.id !== 'presupuesto' || (this.cdps().length > 0 && this.rps().length > 0)) &&
          (s.id !== 'generales' || this.codigosUnspsc().length > 0);
        return [s.id, { conError, completa, pendientes: this.estadoObservaciones.pendientes(s.campos) }];
      }),
    );
  });

  constructor() {
    this.formulario.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.ajustarDependientes());
    // El backend rechazó un cambio porque el contrato se suspendió con la pantalla abierta.
    inject(ContratoSuspendidoService)
      .rechazado$.pipe(takeUntilDestroyed())
      .subscribe((id) => {
        if (id === this.contrato()?.id) {
          this.actualizarEstado(true);
        }
      });
    // Bootstrap falla si el modal se descarta mientras se cierra: en ese caso, al terminar de cerrarse.
    this.destroyRef.onDestroy(() => {
      const elemento = this.modalAnular()?.nativeElement;
      if (this.modal && elemento && this.modalCerrando) {
        elemento.addEventListener('hidden.bs.modal', () => this.modal?.dispose(), { once: true });
      } else {
        this.modal?.dispose();
      }
    });
  }

  ngOnInit(): void {
    this.cargar();
  }

  // ------------------------------------------------------------------ carga

  protected cargar(): void {
    const id = Number(this.id());
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({
      contrato: this.servicio.consultar(id),
      seguimientos: this.servicio.listarSeguimientos(id),
      modificaciones: this.servicio.listarModificaciones(id),
      cdps: this.servicio.listarDocumentos(id, 'cdp'),
      rps: this.servicio.listarDocumentos(id, 'rp'),
      unspsc: this.servicio.listarUnspsc(id),
      polizas: this.servicio.listarPolizas(id),
      suspensiones: this.suspensionesServicio.listar(id),
      conteo: this.observaciones.conteo(id),
      campos: this.observaciones.campos(),
      abogados: this.abogadosServicio.listar(),
      clases: this.clasesServicio.listar(),
      tiposSeguimiento: this.catalogos.listarItems('TIPO_SEGUIMIENTO'),
      fuentes: this.catalogos.listarItems('FUENTE_FINANCIACION'),
      tiposAnticipo: this.catalogos.listarItems('TIPO_ANTICIPO'),
      dependencias: this.dependenciasServicio.listar(),
      ordenadores: this.ordenadoresServicio.listar(),
      tiposAdicion: this.catalogos.listarItems('TIPO_ADICION'),
      aseguradoras: this.catalogos.listarItems('ASEGURADORA'),
    }).subscribe({
      next: (r) => {
        this.listas.set({
          abogados: r.abogados,
          clases: r.clases,
          tiposSeguimiento: r.tiposSeguimiento,
          fuentes: r.fuentes,
          tiposAnticipo: r.tiposAnticipo,
          dependencias: r.dependencias,
          ordenadores: r.ordenadores,
          tiposAdicion: r.tiposAdicion,
          aseguradoras: r.aseguradoras,
        });
        this.seguimientos.set(r.seguimientos);
        this.modificaciones.set(r.modificaciones);
        this.cdps.set(r.cdps);
        this.rps.set(r.rps);
        this.codigosUnspsc.set(r.unspsc);
        this.polizas.set(r.polizas);
        this.suspensiones.set(r.suspensiones);
        this.estadoObservaciones.iniciar(id, r.conteo, r.campos, r.contrato.estado !== 'ANULADO', this.esAdmin());
        this.aplicarContrato(r.contrato);
        this.cargando.set(false);
        afterNextRender(() => this.observarSecciones(), { injector: this.injector });
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  /** Pone el contrato guardado en el formulario y lo deja sin cambios pendientes. */
  private aplicarContrato(contrato: Contrato): void {
    this.contrato.set(contrato);
    this.formulario.reset(valoresDesdeContrato(contrato), { emitEvent: false });
    if (contrato.estado === 'ANULADO' || contrato.estado === 'SUSPENDIDO') {
      this.formulario.disable({ emitEvent: false });
    } else {
      // Al salir de una suspensión el formulario estaba deshabilitado.
      this.formulario.enable({ emitEvent: false });
      if (!this.esAdmin()) {
        // Solo el ADMIN reasigna el responsable y registra la terminación (real y pactada) y el cierre.
        const c = this.formulario.controls;
        [c.responsableId, c.fechaTerminacionPactada, c.fechaTerminacion, c.fechaActaFinal, c.fechaCertificacionPago].forEach(
          (control) => control.disable({ emitEvent: false }),
        );
      }
    }
    this.ajustarDependientes();
    this.formulario.markAsPristine();
    this.formulario.markAsUntouched();
    this.intentos.set(0);
  }

  /** Lista de una sección opcional (pólizas, adiciones, suspensiones), para marcarla en el índice. */
  private listaOpcional(id: string): readonly unknown[] {
    switch (id) {
      case 'polizas':
        return this.polizas();
      case 'suspensiones':
        return this.suspensiones();
      default:
        return this.modificaciones();
    }
  }

  /**
   * Vuelve a pedir el contrato y sus suspensiones: una suspensión cambia el estado (SUSPENDIDO o de
   * vuelta a ejecución), la suspensión vigente y el resumen. Si el contrato entra o sale de la
   * suspensión, o con `forzar`, se aplica completo (el formulario se habilita o deshabilita); si no,
   * se actualizan esos datos sin tocar lo escrito.
   */
  protected actualizarEstado(forzar = false): void {
    const actual = this.contrato();
    if (!actual) {
      return;
    }
    forkJoin({
      contrato: this.servicio.consultar(actual.id),
      suspensiones: this.suspensionesServicio.listar(actual.id),
    }).subscribe({
      next: ({ contrato, suspensiones }) => {
        this.suspensiones.set(suspensiones);
        const cambiaBloqueo = (contrato.estado === 'SUSPENDIDO') !== (actual.estado === 'SUSPENDIDO');
        if (forzar || cambiaBloqueo || !this.formulario.dirty) {
          this.aplicarContrato(contrato);
        } else {
          this.contrato.update((c) =>
            c ? { ...c, estado: contrato.estado, suspensionVigente: contrato.suspensionVigente, resumen: contrato.resumen } : c,
          );
        }
      },
      error: () =>
        this.notificaciones.advertencia(
          'No se pudo actualizar el contrato',
          'La suspensión quedó guardada. Recargue la página para ver el estado del contrato.',
        ),
    });
  }

  private codigoItem(items: CatalogoItem[], id: number | null | undefined): string | null {
    return id === null || id === undefined ? null : (items.find((i) => i.id === Number(id))?.codigo ?? null);
  }

  // ------------------------------------------------------------------ campos dependientes

  /**
   * Campos que aparecen o se fijan según otros (docs: "Comportamiento de los formularios"): otra
   * clase solo con 30 OTROS, entidad solo con recursos de convenio, anticipo "No pactado" en 0 y las
   * fechas habilitadas en orden.
   */
  private ajustarDependientes(): void {
    const c = this.formulario.controls;
    const v = this.formulario.getRawValue();
    const sinEmitir = { emitEvent: false };

    if (!this.contrato() || this.soloLectura()) {
      this.valores.set(v);
      return;
    }

    const clase = this.listas().clases.find((x) => x.id === Number(v.claseContratoId));
    if (!clase?.esOtros && v.otraClase !== '') {
      c.otraClase.setValue('', sinEmitir);
    }
    if (v.recursosDeConvenio !== true && v.entidadFinanciadora !== null) {
      c.entidadFinanciadora.setValue(null, sinEmitir);
    }

    const codigo = this.codigoItem(this.listas().tiposAnticipo, v.tipoAnticipoId);
    if (codigo === null) {
      c.valorAnticipo.setValue(null, sinEmitir);
      c.valorAnticipo.disable(sinEmitir);
    } else if (codigo === ANTICIPO_NO_PACTADO) {
      c.valorAnticipo.setValue(0, sinEmitir);
      c.valorAnticipo.disable(sinEmitir);
    } else {
      if (v.valorAnticipo === 0) {
        c.valorAnticipo.setValue(null, sinEmitir);
      }
      c.valorAnticipo.enable(sinEmitir);
    }

    // Cada fecha se habilita cuando existe la anterior (o si ya tiene valor, para poder corregirla).
    const habilitar = (control: AbstractControl<string>, anterior: string) => {
      if (anterior || control.value) {
        control.enable(sinEmitir);
      } else {
        control.disable(sinEmitir);
      }
    };
    habilitar(c.fechaInicio, v.fechaSuscripcion);
    // Las terminaciones y el acta final solo las escribe el ADMIN: para los demás quedan deshabilitadas.
    if (this.esAdmin()) {
      habilitar(c.fechaTerminacionPactada, c.fechaInicio.value);
      habilitar(c.fechaTerminacion, c.fechaInicio.value);
      habilitar(c.fechaActaFinal, c.fechaTerminacion.value);
    }

    this.valores.set(this.formulario.getRawValue());
  }

  // ------------------------------------------------------------------ mensajes

  /** Mensaje de un campo: validación, error del servidor o regla que cruza campos. */
  protected mensajeError(campo: CampoFormulario): string | null {
    const control = this.formulario.controls[campo];
    const visible = control.touched || control.dirty || this.intentos() > 0;
    if (!visible) {
      return null;
    }
    const errores: ValidationErrors | null = control.errors;
    if (errores) {
      if (errores['servidor']) return errores['servidor'] as string;
      if (errores['required']) return campo === 'objeto' ? 'Escriba el objeto del contrato.' : 'Este dato es obligatorio.';
      if (errores['maxlength'])
        return `Admite máximo ${(errores['maxlength'] as { requiredLength: number }).requiredLength} caracteres.`;
      if (errores['min']) return campo === 'plazoDias' ? 'El plazo debe ser de al menos 1 día.' : 'No puede ser negativo.';
      if (errores['max']) return campo === 'numeroPagos' ? 'Admite máximo 999 pagos.' : 'El valor es demasiado grande.';
      if (errores['entero']) return 'Escriba un número entero.';
      if (errores['centavos']) return 'Escriba el valor en pesos, sin centavos.';
    }
    return this.reglas()[campo] ?? null;
  }

  protected errorSeguimiento(): string | null {
    return this.errorSeguimientoServidor() ?? (this.intentos() > 0 ? (this.reglas().seguimiento ?? null) : null);
  }

  // ------------------------------------------------------------------ guardar

  tieneCambiosSinGuardar(): boolean {
    return this.formulario.dirty && !this.soloLectura();
  }

  @HostListener('window:beforeunload', ['$event'])
  protected avisarAntesDeSalir(evento: BeforeUnloadEvent): void {
    if (this.tieneCambiosSinGuardar()) {
      evento.preventDefault();
    }
  }

  /** Copia la terminación pactada sugerida en el campo; se guarda con el contrato. */
  protected usarPactadaSugerida(): void {
    const sugerida = this.pactadaSugerida();
    const control = this.formulario.controls.fechaTerminacionPactada;
    if (!sugerida || control.disabled) {
      return;
    }
    control.setValue(sugerida);
    control.markAsDirty();
    control.markAsTouched();
  }

  /**
   * Botón de la sección de seguimiento: guarda el contrato con el tipo de seguimiento nuevo y abre el
   * registro del supervisor o interventor. Si el contrato aún no está suscrito y ya se escribió la
   * suscripción, esas fechas se guardan después: la suscripción exige al supervisor registrado.
   */
  protected guardarYRegistrarSeguimiento(): void {
    const diferirFechas = !this.contrato()?.fechaSuscripcion && !!this.valores().fechaSuscripcion;
    this.guardar({
      diferirFechas,
      despues: () =>
        afterNextRender(() => this.seccionSeguimiento()?.abrirRegistro(), { injector: this.injector }),
    });
  }

  protected guardar(opciones: { diferirFechas?: boolean; despues?: () => void } = {}): void {
    const contrato = this.contrato();
    if (!contrato || this.soloLectura() || this.guardando()) {
      return;
    }
    this.intentos.update((n) => n + 1);
    this.errorGeneral.set(null);
    this.errorSeguimientoServidor.set(null);
    const escrito = this.formulario.getRawValue();
    // Fechas que se dejan en el formulario para guardarlas después (contrato sin suscripción guardada).
    const pendientes = opciones.diferirFechas
      ? {
          fechaSuscripcion: escrito.fechaSuscripcion,
          fechaInicio: escrito.fechaInicio,
          fechaTerminacionPactada: escrito.fechaTerminacionPactada,
          fechaTerminacion: escrito.fechaTerminacion,
          fechaActaFinal: escrito.fechaActaFinal,
        }
      : null;
    const v = pendientes
      ? {
          ...escrito,
          fechaSuscripcion: '',
          fechaInicio: '',
          fechaTerminacionPactada: '',
          fechaTerminacion: '',
          fechaActaFinal: '',
        }
      : escrito;
    const reglas = pendientes ? evaluarReglas(v, { ...this.contexto, anio: contrato.anio }) : this.reglas();
    if (this.formulario.invalid || Object.keys(reglas).length > 0) {
      this.formulario.markAllAsTouched();
      this.errorGeneral.set('Revise los campos marcados en naranja antes de guardar.');
      this.enfocarError();
      return;
    }

    const cierre = aCierre(v);
    // El cierre solo lo registra el ADMIN (para el abogado esos campos están deshabilitados).
    const cierreCambio =
      this.esAdmin() &&
      (cierre.fechaActaFinal !== contrato.fechaActaFinal ||
        cierre.fechaCertificacionPago !== contrato.presupuesto.fechaCertificacionPago);
    // Si la primera petición pasa y la segunda falla, el contrato ya cambió en el servidor.
    let parcial: Contrato | null = null;
    const recordar = tap<Contrato>((c) => (parcial = c));
    const actualizar = () => this.servicio.actualizar(contrato.id, aPeticion(v)).pipe(recordar);
    const cerrar = () => this.servicio.registrarCierre(contrato.id, cierre).pipe(recordar);
    // Quitar el acta final va primero: el PUT rechazaría quitar la terminación con acta final.
    const quitaActa = contrato.fechaActaFinal !== null && cierre.fechaActaFinal === null;
    let solicitud: Observable<Contrato>;
    if (!cierreCambio) {
      solicitud = actualizar();
    } else if (quitaActa) {
      solicitud = cerrar().pipe(concatMap(() => actualizar()));
    } else {
      solicitud = actualizar().pipe(concatMap(() => cerrar()));
    }

    this.guardando.set(true);
    solicitud.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        const cambioEstado = guardado.estado !== contrato.estado;
        this.aplicarContrato(guardado);
        if (pendientes) {
          // Vuelven al formulario como cambios sin guardar.
          this.formulario.patchValue(pendientes);
          this.formulario.markAsDirty();
        }
        this.notificaciones.exito(
          'Contrato guardado',
          pendientes
            ? 'La fecha de suscripción quedó escrita sin guardar: guárdela después de registrar al supervisor o interventor.'
            : cambioEstado
              ? `El contrato ${guardado.numero} quedó ${ETIQUETAS_ESTADO[guardado.estado].toLowerCase()}.`
              : `Se guardaron los cambios del contrato ${guardado.numero}.`,
        );
        opciones.despues?.();
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        // La parte que sí se guardó queda como referencia; el formulario conserva lo escrito.
        if (parcial) {
          this.contrato.set(parcial);
        }
        this.mostrarErrorServidor(aErrorRespuesta(error));
      },
    });
  }

  /** Ubica el error del backend junto a su campo; si no se reconoce, lo muestra arriba. */
  private mostrarErrorServidor(error: ErrorRespuesta): void {
    let ubicado = false;
    const marcar = (campo: CampoFormulario | 'seguimiento' | null, mensaje: string) => {
      if (campo === 'seguimiento') {
        this.errorSeguimientoServidor.set(mensaje);
        ubicado = true;
      } else if (campo) {
        const control = this.formulario.controls[campo];
        control.setErrors({ ...(control.errors ?? {}), servidor: mensaje });
        control.markAsTouched();
        ubicado = true;
      }
    };

    for (const [clave, mensaje] of Object.entries(error.errores ?? {})) {
      marcar(campoDeClave(clave), mensaje);
    }
    if (!ubicado && error.codigoHttp === 400) {
      const faltantes = camposFaltantesDeMensaje(error.mensaje);
      if (faltantes) {
        faltantes.forEach((campo) =>
          marcar(campo, campo === 'seguimiento' ? error.mensaje : 'Es obligatorio para registrar la suscripción.'),
        );
        marcar('fechaSuscripcion', error.mensaje);
      } else {
        marcar(campoDeMensaje(error.mensaje), error.mensaje);
      }
    }
    this.errorGeneral.set(
      ubicado ? `No se pudo guardar el contrato: ${error.mensaje} Revise los campos marcados en naranja.` : error.mensaje,
    );
    this.enfocarError();
  }

  private enfocarError(): void {
    // Primero el campo con error (el aviso general lo resume); si el error no es de un campo, el aviso.
    afterNextRender(
      () =>
        (
          document.querySelector<HTMLElement>('.expediente form [aria-invalid="true"]') ??
          document.querySelector<HTMLElement>('.expediente .error-general')
        )?.focus(),
      { injector: this.injector },
    );
  }

  /**
   * Una adición cambió el valor final, el plazo total y el saldo: se recalcula el resumen sin tocar
   * el formulario (puede tener cambios sin guardar).
   */
  protected recalcularResumen(): void {
    const id = this.contrato()?.id;
    if (id === undefined) {
      return;
    }
    this.servicio.consultarResumen(id).subscribe({
      next: (resumen) => this.contrato.update((c) => (c ? { ...c, resumen } : c)),
      error: () =>
        this.notificaciones.advertencia(
          'No se pudo actualizar el resumen',
          'La adición quedó guardada. Recargue la página para ver el valor final y el saldo recalculados.',
        ),
    });
  }

  // ------------------------------------------------------------------ índice

  protected irA(id: string): void {
    const seccion = document.getElementById(`seccion-${id}`);
    seccion?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    seccion?.focus({ preventScroll: true });
    this.seccionActiva.set(id);
  }

  /** Marca en el índice la sección visible. */
  private observarSecciones(): void {
    if (typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observador = new IntersectionObserver(
      (entradas) => {
        const visible = entradas.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) {
          this.seccionActiva.set(visible.target.id.replace('seccion-', ''));
        }
      },
      { rootMargin: '-20% 0px -60% 0px' },
    );
    document.querySelectorAll('.expediente section[id^="seccion-"]').forEach((s) => observador.observe(s));
    this.destroyRef.onDestroy(() => observador.disconnect());
  }

  // ------------------------------------------------------------------ anulación

  protected abrirAnular(): void {
    this.motivo.reset('');
    this.intentoAnular.set(false);
    this.errorAnular.set(null);
    const elemento = this.modalAnular()?.nativeElement;
    if (!elemento) {
      return;
    }
    if (!this.modal) {
      this.modal = new Modal(elemento);
      elemento.addEventListener('hide.bs.modal', () => (this.modalCerrando = true));
      elemento.addEventListener('hidden.bs.modal', () => (this.modalCerrando = false));
      elemento.addEventListener('shown.bs.modal', () => elemento.querySelector<HTMLElement>('#motivo-anulacion')?.focus());
    }
    this.modal.show();
  }

  protected mensajeMotivo(): string | null {
    if (!this.motivo.errors || !(this.intentoAnular() || this.motivo.touched)) {
      return null;
    }
    return this.motivo.errors['required']
      ? 'Escriba el motivo de la anulación.'
      : `El motivo admite máximo ${LIMITES_CONTRATO.motivo} caracteres.`;
  }

  protected anular(): void {
    const contrato = this.contrato();
    this.intentoAnular.set(true);
    if (!contrato || this.motivo.invalid || this.anulando()) {
      return;
    }
    this.anulando.set(true);
    this.servicio.anular(contrato.id, this.motivo.value.trim()).subscribe({
      next: (anulado) => {
        this.anulando.set(false);
        this.modal?.hide();
        this.estadoObservaciones.contratoAdmiteNuevas.set(false);
        this.aplicarContrato(anulado);
        this.notificaciones.exito(
          `Se anuló el número ${anulado.numero}`,
          'El contrato quedó de solo lectura y su número no se volverá a usar.',
        );
      },
      error: (error: unknown) => {
        this.anulando.set(false);
        this.errorAnular.set(aErrorRespuesta(error).mensaje);
      },
    });
  }
}
