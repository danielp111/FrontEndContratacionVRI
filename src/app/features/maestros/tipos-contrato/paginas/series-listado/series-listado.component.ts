import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, merge, of, startWith, switchMap, tap } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { PaginacionLocal } from '@shared/utilidades/paginacion-local';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import {
  Consecutivo,
  SerieDocumental,
  TipoContrato,
  aniosRecientes,
  compararCodigosSerie,
} from '../../modelos/tipo-contrato';
import { TipoContratoService } from '../../servicios/tipo-contrato.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';

/** Fila de la tabla: la serie, los tipos que la usan y su consecutivo en el año elegido. */
interface FilaSerie {
  serie: SerieDocumental;
  tipos: string[];
  /** undefined mientras carga o si no se pudo consultar. */
  consecutivo: Consecutivo | undefined;
}

/**
 * Listado de series documentales en orden TRD (6.1-17.3 antes que 6.1-17.13), con los tipos que
 * usan cada serie y el último número emitido en el año elegido. Los consecutivos llegan en una sola
 * consulta (`/series-documentales/consecutivos/{anio}`); si fallan, la tabla se muestra igual.
 */
@Component({
  selector: 'app-series-listado',
  imports: [OcupaFilaDirective, PaginadorComponent, ReactiveFormsModule, RouterLink, TooltipDirective],
  templateUrl: './series-listado.component.html',
  styleUrl: './series-listado.component.scss',
})
export class SeriesListadoComponent {
  private readonly servicio = inject(TipoContratoService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly anios = aniosRecientes();

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
    anio: new FormControl(this.anios[0], { nonNullable: true }),
  });
  private readonly valoresFiltro = toSignal(this.filtros.valueChanges, { initialValue: this.filtros.getRawValue() });

  private readonly series = signal<SerieDocumental[]>([]);
  private readonly tipos = signal<TipoContrato[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());

  /** Consecutivos del año elegido por serie; null si no se pudieron consultar. */
  protected readonly cargandoConsecutivos = signal(true);
  protected readonly consecutivos = toSignal(
    this.filtros.controls.anio.valueChanges.pipe(
      startWith(this.filtros.controls.anio.value),
      tap(() => this.cargandoConsecutivos.set(true)),
      switchMap((anio) =>
        this.servicio.listarConsecutivos(Number(anio)).pipe(
          map((lista) => new Map(lista.map((c) => [c.serieId, c]))),
          catchError(() => of(null)),
        ),
      ),
      tap(() => this.cargandoConsecutivos.set(false)),
      takeUntilDestroyed(),
    ),
    { initialValue: new Map<number, Consecutivo>() as Map<number, Consecutivo> | null },
  );

  protected readonly anioElegido = computed(() => Number(this.valoresFiltro().anio ?? this.anios[0]));

  protected readonly filas = computed<FilaSerie[]>(() => {
    const { texto = '', estado = 'todos' } = this.valoresFiltro();
    const buscado = normalizarParaBusqueda(texto);
    const consecutivos = this.consecutivos();
    return [...this.series()]
      .sort((a, b) => compararCodigosSerie(a.codigo, b.codigo))
      .map((serie) => ({
        serie,
        tipos: this.tipos()
          .filter((t) => t.serieId === serie.id)
          .map((t) => t.nombre),
        consecutivo: consecutivos?.get(serie.id),
      }))
      .filter(
        (f) =>
          (estado === 'todos' || f.serie.activo === (estado === 'activos')) &&
          (buscado === '' || normalizarParaBusqueda(`${f.serie.codigo} ${f.tipos.join(' ')}`).includes(buscado)),
      );
  });

  /** 10 filas por página; buscar o cambiar el estado vuelve a la primera (el año no cambia las filas). */
  protected readonly paginacion = new PaginacionLocal(this.filas);

  protected readonly hayFiltros = computed(
    () => (this.valoresFiltro().texto ?? '').trim() !== '' || this.valoresFiltro().estado !== 'todos',
  );

  constructor() {
    merge(this.filtros.controls.texto.valueChanges, this.filtros.controls.estado.valueChanges)
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.paginacion.reiniciar());
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({ series: this.servicio.listarSeries(), tipos: this.servicio.listarTipos() }).subscribe({
      next: ({ series, tipos }) => {
        this.series.set(series);
        this.tipos.set(tipos);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected limpiarFiltros(): void {
    this.filtros.patchValue({ texto: '', estado: 'todos' });
  }

  /** Interruptor de la columna Activo; si el backend falla, vuelve a su posición. */
  protected cambiarEstado(serie: SerieDocumental, tipos: string[], interruptor: HTMLInputElement): void {
    const activar = !serie.activo;
    this.marcarCambiando(serie.id, true);
    this.servicio.cambiarEstadoSerie(serie.id, activar).subscribe({
      next: (actualizada) => {
        this.series.update((lista) => lista.map((s) => (s.id === actualizada.id ? actualizada : s)));
        this.marcarCambiando(serie.id, false);
        if (activar) {
          this.notificaciones.exito('Serie activada', `La serie ${actualizada.codigo} vuelve a generar números.`);
        } else if (tipos.length) {
          this.notificaciones.advertencia(
            'Serie inactivada',
            `La serie ${actualizada.codigo} ya no genera números: ${tipos.join(', ')} dejan de ofrecerse para contratos nuevos.`,
          );
        } else {
          this.notificaciones.exito('Serie inactivada', `La serie ${actualizada.codigo} ya no genera números.`);
        }
      },
      error: (error: unknown) => {
        this.marcarCambiando(serie.id, false);
        interruptor.checked = serie.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar la serie' : 'No se pudo inactivar la serie',
          aErrorRespuesta(error).mensaje,
        );
      },
    });
  }

  private marcarCambiando(id: number, enCurso: boolean): void {
    this.cambiando.update((actual) => {
      const nuevo = new Set(actual);
      if (enCurso) {
        nuevo.add(id);
      } else {
        nuevo.delete(id);
      }
      return nuevo;
    });
  }
}
