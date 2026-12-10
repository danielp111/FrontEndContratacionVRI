import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';
import {
  formatearFecha,
  formatearFechaHora,
  formatearNumero,
  formatearPesos,
  formatearPorcentaje,
} from '@shared/utilidades/formato';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';

import {
  FORMULARIOS_SIRECI,
  FilaSireci,
  FormularioSireci,
  PeriodoSireci,
  aFormularioSireci,
  documentoSireci,
  nombreFormulario,
  textoPeriodo,
} from '../../modelos/reporte-sireci';
import { ReporteSireciService } from '../../servicios/reporte-sireci.service';

/**
 * Un mes del reporte SIRECI tal como se generó, con una pestaña por formulario: F5.2 (contratos) y
 * F5.4 (convenios). Muestra las columnas principales de cada fila y descarga el Excel del formulario
 * elegido. El formulario va en la URL (`?formulario=F5_4`). La búsqueda y la paginación se hacen en el
 * navegador.
 */
@Component({
  selector: 'app-sireci-detalle',
  imports: [ReactiveFormsModule, RouterLink, PaginadorComponent, OcupaFilaDirective],
  templateUrl: './sireci-detalle.component.html',
  styleUrl: './sireci-detalle.component.scss',
})
export class SireciDetalleComponent {
  /** De la ruta `reportes/sireci/:anio/:mes`. */
  readonly anio = input.required<string>();
  readonly mes = input.required<string>();
  /** Del parámetro `?formulario=`; sin él, el F5.2. */
  readonly formulario = input<string | undefined>();

  private readonly servicio = inject(ReporteSireciService);
  private readonly notificaciones = inject(NotificacionService);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearFechaHora = formatearFechaHora;
  protected readonly formatearNumero = formatearNumero;
  protected readonly formatearPesos = formatearPesos;
  protected readonly formatearPorcentaje = formatearPorcentaje;
  protected readonly documentoSireci = documentoSireci;
  protected readonly formularios = FORMULARIOS_SIRECI;
  protected readonly nombreFormulario = nombreFormulario;

  /** El formulario que se muestra. */
  protected readonly elegido = computed<FormularioSireci>(() => aFormularioSireci(this.formulario()));
  protected readonly esF54 = computed(() => this.elegido() === 'F5_4');

  protected readonly periodo = signal<PeriodoSireci | null>(null);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly descargando = signal(false);
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(25);

  protected readonly buscar = new FormControl('', { nonNullable: true });
  private readonly textoBuscado = toSignal(this.buscar.valueChanges, { initialValue: '' });

  /** "noviembre de 2026"; vacío si la ruta no trae un mes válido. */
  protected readonly texto = computed(() => {
    const anio = Number(this.anio());
    const mes = Number(this.mes());
    return Number.isInteger(anio) && Number.isInteger(mes) && mes >= 1 && mes <= 12 ? textoPeriodo(anio, mes) : '';
  });

  protected readonly filas = computed(() => {
    const buscado = normalizarParaBusqueda(this.textoBuscado());
    const filas = this.periodo()?.filas ?? [];
    if (!buscado) {
      return filas;
    }
    return filas.filter((f) =>
      normalizarParaBusqueda(
        `${f.numeroContrato} ${f.contratista.nombre ?? ''} ${documentoSireci(f.contratista)} ` +
          `${f.entidadNombre ?? ''} ${f.entidadNit ?? ''} ${f.objeto ?? ''}`,
      ).includes(buscado),
    );
  });

  protected readonly filasPagina = computed(() => {
    const desde = this.pagina() * this.tamanio();
    return this.filas().slice(desde, desde + this.tamanio());
  });

  constructor() {
    effect(() => {
      const anio = this.anio();
      const mes = this.mes();
      const formulario = this.elegido();
      untracked(() => this.cargar(anio, mes, formulario));
    });
    this.buscar.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.pagina.set(0));
  }

  protected recargar(): void {
    this.cargar(this.anio(), this.mes(), this.elegido());
  }

  /** Filas de cada formulario en el periodo, para las pestañas. */
  protected cantidad(p: PeriodoSireci, formulario: FormularioSireci): number {
    return formulario === 'F5_4' ? p.convenios : p.contratos;
  }

  /** Valor del parámetro `formulario` en el enlace de la pestaña: sin parámetro para el F5.2. */
  protected parametros(formulario: FormularioSireci): { formulario: string | null } {
    return { formulario: formulario === 'F5_4' ? formulario : null };
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }

  /** ¿La fila tiene datos que conviene revisar antes de enviar? */
  protected sinSupervision(f: FilaSireci): boolean {
    return !f.supervisor.nombre && !f.interventor.nombre;
  }

  protected descargar(): void {
    const p = this.periodo();
    if (!p || this.descargando()) {
      return;
    }
    this.descargando.set(true);
    this.servicio.guardarExcel(p.anio, p.mes, this.elegido()).subscribe({
      next: () => this.descargando.set(false),
      error: (error: unknown) => {
        this.descargando.set(false);
        this.notificaciones.error('No se pudo descargar el Excel', aErrorRespuesta(error).mensaje);
      },
    });
  }

  private cargar(anio: string, mes: string, formulario: FormularioSireci): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.periodo.set(null);
    this.pagina.set(0);
    if (!this.texto()) {
      this.errorCarga.set({ codigoError: '', mensaje: 'La dirección no corresponde a un mes válido.', codigoHttp: 404 });
      this.cargando.set(false);
      return;
    }
    this.servicio.consultar(Number(anio), Number(mes), formulario).subscribe({
      next: (periodo) => {
        this.periodo.set(periodo);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }
}
