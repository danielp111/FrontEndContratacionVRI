import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  Observable,
  Subject,
  catchError,
  forkJoin,
  map,
  merge,
  of,
  startWith,
  switchMap,
} from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { ETIQUETAS_ESTADO, claseEstado } from '@features/contratos/modelos/contrato';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { formatearFecha, formatearNumero } from '@shared/utilidades/formato';
import { PaginacionLocal } from '@shared/utilidades/paginacion-local';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';

import {
  FilaBarra,
  TablaBarrasComponent,
} from '../../componentes/tabla-barras/tabla-barras.component';
import {
  ConteoPorEstado,
  ConteoPorFecha,
  ConteoPorFuente,
  ConteoPorProyecto,
  TipoTerminacion,
  porcentaje,
  rangoDelMes,
  textoMes,
} from '../../modelos/estadistica';
import { EstadisticaService } from '../../servicios/estadistica.service';

/** Filas por página que ofrecen las tablas de proyectos y de terminaciones; la primera es la inicial. */
export const TAMANIOS_PAGINA = [10, 20] as const;
/** Vigencias que ofrece el filtro, contando la actual. */
const VIGENCIAS_OFRECIDAS = 5;

interface Conteos {
  /** Vigencia pedida (null = todos los años). Se guarda aquí y no se lee de la respuesta. */
  anio: number | null;
  fuentes: ConteoPorFuente;
  proyectos: ConteoPorProyecto;
  estados: ConteoPorEstado;
}

interface ConsultaTerminaciones {
  mes: string;
  tipo: TipoTerminacion;
}

/** Una cifra del resumen: el número, qué cuenta y una línea que lo explica. */
interface Cifra {
  valor: number;
  texto: string;
  detalle: string;
}

/** "1 contrato" / "3 contratos". */
function contratos(n: number): string {
  return `${formatearNumero(n)} ${n === 1 ? 'contrato' : 'contratos'}`;
}

type Resultado<T> = { datos: T; error: null } | { datos: null; error: ErrorRespuesta };

/** Mes en curso "AAAA-MM", según el reloj del navegador. */
export function mesActual(hoy = new Date()): string {
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;
}

/** La respuesta o el error, sin cortar el flujo (para seguir oyendo los filtros después de un error). */
function capturar<T>(fuente: Observable<T>): Observable<Resultado<T>> {
  return fuente.pipe(
    map((datos) => ({ datos, error: null }) as Resultado<T>),
    catchError((error: unknown) =>
      of({ datos: null, error: aErrorRespuesta(error) } as Resultado<T>),
    ),
  );
}

/**
 * Estadísticas de contratos para los tres roles: por estado (suscritos en la vigencia), por fuente de
 * financiación y por proyecto, filtradas por vigencia; y los contratos que terminan en un mes (por la
 * terminación pactada o la real). Cifras de todos los contratos, sin los anulados. Solo el ADMIN abre
 * el expediente desde la lista (el abogado solo puede abrir los suyos y el vicerrector aún no tiene
 * expediente).
 */
@Component({
  selector: 'app-estadisticas-pagina',
  imports: [PaginadorComponent, ReactiveFormsModule, RouterLink, TablaBarrasComponent],
  templateUrl: './estadisticas-pagina.component.html',
  styleUrl: './estadisticas-pagina.component.scss',
})
export class EstadisticasPaginaComponent {
  private readonly servicio = inject(EstadisticaService);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly formatearNumero = formatearNumero;
  protected readonly formatearFecha = formatearFecha;
  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;

  private readonly anioActual = new Date().getFullYear();
  protected readonly vigencias = Array.from(
    { length: VIGENCIAS_OFRECIDAS },
    (_, i) => this.anioActual - i,
  );

  /** Vigencia de los conteos: un año, o '' para todos los años. */
  protected readonly vigencia = new FormControl<string>(String(this.anioActual), {
    nonNullable: true,
  });
  /** Mes de las terminaciones, "AAAA-MM". */
  protected readonly mes = new FormControl<string>(mesActual(), { nonNullable: true });
  protected readonly tipo = new FormControl<TipoTerminacion>('pactada', { nonNullable: true });

  protected readonly conteos = signal<Conteos | null>(null);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);

  protected readonly terminaciones = signal<ConteoPorFecha | null>(null);
  protected readonly cargandoTerminaciones = signal(true);
  protected readonly errorTerminaciones = signal<ErrorRespuesta | null>(null);
  /** Mes y tipo de la última consulta respondida, para el texto del resultado. */
  private readonly consultaTerminaciones = signal<ConsultaTerminaciones | null>(null);
  /** Contratos del mes, en el orden del backend (por fecha), paginados en el navegador. */
  private readonly contratosTerminan = computed(() => this.terminaciones()?.contratos ?? []);
  protected readonly paginacionTerminaciones = new PaginacionLocal(
    this.contratosTerminan,
    TAMANIOS_PAGINA[0],
  );

  /** Búsqueda de proyectos por código o nombre (sin tildes ni mayúsculas). */
  protected readonly buscarProyecto = new FormControl<string>('', { nonNullable: true });
  private readonly textoProyecto = toSignal(this.buscarProyecto.valueChanges, {
    initialValue: '',
  });
  protected readonly tamaniosPagina = TAMANIOS_PAGINA;

  private readonly recargarConteos = new Subject<void>();
  private readonly recargarTerminaciones = new Subject<void>();

  /** La vigencia de los datos mostrados, en texto. */
  protected readonly textoVigencia = computed(() => {
    const anio = this.conteos()?.anio;
    return anio ? `la vigencia ${anio}` : 'todos los años';
  });

  /** Las cuatro cifras del resumen, redactadas para leerse sin explicación. */
  protected readonly cifras = computed<Cifra[]>(() => {
    const c = this.conteos();
    if (!c) return [];
    const total = c.fuentes.totalContratos;
    const suscritos = c.estados.total;
    const enTramite = Math.max(0, total - suscritos);
    const delTotal = (n: number) => `Son el ${porcentaje(n, total)} % del total.`;
    return [
      {
        valor: total,
        texto: c.anio ? `contratos en la vigencia ${c.anio}` : 'contratos en todas las vigencias',
        detalle: 'Números asignados, sin contar los anulados.',
      },
      {
        valor: suscritos,
        texto: suscritos === 1 ? 'contrato suscrito' : 'contratos suscritos',
        detalle:
          enTramite === 0
            ? 'Ya están firmados. Ninguno sigue en trámite.'
            : `Ya están firmados. ${contratos(enTramite)} ${enTramite === 1 ? 'sigue' : 'siguen'} en trámite.`,
      },
      {
        valor: c.fuentes.sinFuente,
        texto: 'contratos sin fuente de financiación',
        detalle: `${delTotal(c.fuentes.sinFuente)} Falta registrar la fuente en el contrato.`,
      },
      {
        valor: c.proyectos.sinProyecto,
        texto: 'contratos sin proyecto asociado',
        detalle: `${delTotal(c.proyectos.sinProyecto)} Revise si deben tener uno.`,
      },
    ];
  });

  protected readonly filasEstado = computed<FilaBarra[]>(
    () =>
      this.conteos()?.estados.estados.map((e) => ({
        etiqueta: ETIQUETAS_ESTADO[e.estado],
        cantidad: e.cantidad,
        insignia: claseEstado(e.estado),
      })) ?? [],
  );

  protected readonly filasFuente = computed<FilaBarra[]>(() => {
    const f = this.conteos()?.fuentes;
    if (!f) return [];
    const filas: FilaBarra[] = f.fuentes.map((x) => ({ etiqueta: x.nombre, cantidad: x.cantidad }));
    return f.sinFuente > 0
      ? [...filas, { etiqueta: 'Sin fuente registrada', cantidad: f.sinFuente, atenuada: true }]
      : filas;
  });

  /** Proyectos con contratos, de más a menos contratos (y por código si empatan). */
  private readonly proyectosOrdenados = computed(() =>
    [...(this.conteos()?.proyectos.proyectos ?? [])].sort(
      (a, b) => b.cantidad - a.cantidad || a.id - b.id,
    ),
  );

  protected readonly proyectosFiltrados = computed(() => {
    const buscado = normalizarParaBusqueda(this.textoProyecto());
    const proyectos = this.proyectosOrdenados();
    return buscado === ''
      ? proyectos
      : proyectos.filter((p) => normalizarParaBusqueda(`${p.id} ${p.nombre}`).includes(buscado));
  });

  protected readonly paginacionProyectos = new PaginacionLocal(
    this.proyectosFiltrados,
    TAMANIOS_PAGINA[0],
  );

  protected readonly filasProyecto = computed<FilaBarra[]>(() =>
    this.paginacionProyectos.visibles().map((p) => ({
      etiqueta: `${p.id} · ${p.nombre}`,
      cantidad: p.cantidad,
    })),
  );

  /** Contratos del proyecto con más contratos: llena la barra en todas las páginas. */
  protected readonly mayorProyecto = computed(() => this.proyectosOrdenados()[0]?.cantidad ?? 0);

  /** "3 contratos con vencimiento del plazo en diciembre de 2026". */
  protected readonly textoTerminaciones = computed(() => {
    const r = this.terminaciones();
    const c = this.consultaTerminaciones();
    if (!r || !c) return '';
    const contratos = r.cantidad === 1 ? 'contrato' : 'contratos';
    const fecha = c.tipo === 'pactada' ? 'vencimiento del plazo' : 'terminación efectiva';
    return `${formatearNumero(r.cantidad)} ${contratos} con ${fecha} en ${textoMes(c.mes)}`;
  });

  constructor() {
    // Conteos de la vigencia. switchMap descarta la respuesta de una vigencia anterior.
    merge(this.vigencia.valueChanges, this.recargarConteos)
      .pipe(
        startWith(null),
        map(() => this.vigencia.value),
        switchMap((v) => {
          this.cargando.set(true);
          this.errorCarga.set(null);
          return capturar(this.pedirConteos(v === '' ? null : Number(v)));
        }),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.cargando.set(false);
        this.errorCarga.set(r.error);
        if (r.datos) {
          this.conteos.set(r.datos);
          this.paginacionProyectos.reiniciar();
        }
      });

    // Una búsqueda nueva empieza en la primera página.
    this.buscarProyecto.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.paginacionProyectos.reiniciar());

    // Terminaciones del mes, al cambiar el mes o el tipo de fecha.
    merge(this.mes.valueChanges, this.tipo.valueChanges, this.recargarTerminaciones)
      .pipe(
        startWith(null),
        map((): ConsultaTerminaciones => ({ mes: this.mes.value, tipo: this.tipo.value })),
        switchMap((c) => {
          this.errorTerminaciones.set(null);
          if (!/^\d{4}-\d{2}$/.test(c.mes)) {
            // Mes borrado: no se consulta hasta que elija uno.
            this.cargandoTerminaciones.set(false);
            this.terminaciones.set(null);
            this.consultaTerminaciones.set(null);
            return of(null);
          }
          this.cargandoTerminaciones.set(true);
          const { desde, hasta } = rangoDelMes(c.mes);
          return capturar(this.servicio.porTerminacion(c.tipo, desde, hasta)).pipe(
            map((r) => ({ r, c })),
          );
        }),
        takeUntilDestroyed(),
      )
      .subscribe((respuesta) => {
        if (!respuesta) return;
        this.cargandoTerminaciones.set(false);
        this.errorTerminaciones.set(respuesta.r.error);
        this.terminaciones.set(respuesta.r.datos);
        this.paginacionTerminaciones.reiniciar();
        this.consultaTerminaciones.set(respuesta.r.datos ? respuesta.c : null);
      });
  }

  protected limpiarBusquedaProyecto(): void {
    this.buscarProyecto.setValue('');
  }

  private pedirConteos(anio: number | null): Observable<Conteos> {
    // "Por estado" cuenta los suscritos en la vigencia; con todos los años, en cualquier fecha.
    const desde = anio === null ? '2000-01-01' : `${anio}-01-01`;
    const hasta = anio === null ? '2100-12-31' : `${anio}-12-31`;
    return forkJoin({
      fuentes: this.servicio.porFuenteFinanciacion(anio),
      proyectos: this.servicio.porProyecto(anio),
      estados: this.servicio.porEstado(desde, hasta),
    }).pipe(map((r) => ({ ...r, anio })));
  }

  protected reintentar(): void {
    this.recargarConteos.next();
  }

  protected reintentarTerminaciones(): void {
    this.recargarTerminaciones.next();
  }
}
