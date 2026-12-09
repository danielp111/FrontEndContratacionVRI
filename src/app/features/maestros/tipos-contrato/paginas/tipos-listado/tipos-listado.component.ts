import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { PaginacionLocal } from '@shared/utilidades/paginacion-local';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { SerieDocumental, TipoContrato } from '../../modelos/tipo-contrato';
import { TipoContratoService } from '../../servicios/tipo-contrato.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';

/**
 * Listado de tipos de contrato con su serie documental. Tipos y series llegan completos (son pocos):
 * la búsqueda, el filtro y la paginación se hacen en el navegador. Las series sirven para avisar si un tipo activo
 * no se ofrece porque su serie está inactiva.
 */
@Component({
  selector: 'app-tipos-listado',
  imports: [OcupaFilaDirective, PaginadorComponent, ReactiveFormsModule, RouterLink, TooltipDirective],
  templateUrl: './tipos-listado.component.html',
  styleUrl: './tipos-listado.component.scss',
})
export class TiposListadoComponent {
  private readonly servicio = inject(TipoContratoService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });
  private readonly valoresFiltro = toSignal(this.filtros.valueChanges, { initialValue: this.filtros.getRawValue() });

  protected readonly tipos = signal<TipoContrato[]>([]);
  private readonly series = signal<SerieDocumental[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());

  /** Ids de las series inactivas: sus tipos no se ofrecen aunque estén activos. */
  protected readonly seriesInactivas = computed(
    () => new Set(this.series().filter((s) => !s.activo).map((s) => s.id)),
  );

  protected readonly filtrados = computed(() => {
    const { texto = '', estado = 'todos' } = this.valoresFiltro();
    const buscado = normalizarParaBusqueda(texto);
    return this.tipos().filter(
      (t) =>
        (estado === 'todos' || t.activo === (estado === 'activos')) &&
        (buscado === '' || normalizarParaBusqueda(`${t.nombre} ${t.serieCodigo}`).includes(buscado)),
    );
  });

  /** 10 filas por página; un filtro nuevo vuelve a la primera. */
  protected readonly paginacion = new PaginacionLocal(this.filtrados);

  protected readonly hayFiltros = computed(
    () => (this.valoresFiltro().texto ?? '').trim() !== '' || this.valoresFiltro().estado !== 'todos',
  );

  constructor() {
    this.filtros.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.paginacion.reiniciar());
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({ tipos: this.servicio.listarTipos(), series: this.servicio.listarSeries() }).subscribe({
      next: ({ tipos, series }) => {
        this.tipos.set(tipos);
        this.series.set(series);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected limpiarFiltros(): void {
    this.filtros.reset({ texto: '', estado: 'todos' });
  }

  /** Interruptor de la columna Activo; si el backend falla, vuelve a su posición. */
  protected cambiarEstado(tipo: TipoContrato, interruptor: HTMLInputElement): void {
    const activar = !tipo.activo;
    this.marcarCambiando(tipo.id, true);
    this.servicio.cambiarEstadoTipo(tipo.id, activar).subscribe({
      next: (actualizado) => {
        this.tipos.update((lista) => lista.map((t) => (t.id === actualizado.id ? actualizado : t)));
        this.marcarCambiando(tipo.id, false);
        this.notificaciones.exito(
          activar ? 'Tipo de contrato activado' : 'Tipo de contrato inactivado',
          activar
            ? `${actualizado.nombre} vuelve a ofrecerse para contratos nuevos.`
            : `${actualizado.nombre} ya no se ofrece para contratos nuevos ni genera números. Los contratos existentes no cambian.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(tipo.id, false);
        interruptor.checked = tipo.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar el tipo de contrato' : 'No se pudo inactivar el tipo de contrato',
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
