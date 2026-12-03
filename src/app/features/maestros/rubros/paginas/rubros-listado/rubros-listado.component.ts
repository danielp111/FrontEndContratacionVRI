import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { PaginaRespuesta, paginaVacia } from '@core/modelos/pagina-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { FiltroRubros, Rubro } from '../../modelos/rubro';
import { RubroService } from '../../servicios/rubro.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';

/** Espera tras la última tecla antes de buscar, para no pedir una página por cada letra. */
export const ESPERA_BUSQUEDA_MS = 300;

type Resultado = { pagina: PaginaRespuesta<Rubro> } | { error: ErrorRespuesta };

/**
 * Listado de rubros presupuestales con búsqueda, filtro y paginación en el servidor
 * (`GET /api/rubros`). El orden por código lo define el backend.
 */
@Component({
  selector: 'app-rubros-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, PaginadorComponent, TooltipDirective],
  templateUrl: './rubros-listado.component.html',
  styleUrl: './rubros-listado.component.scss',
})
export class RubrosListadoComponent {
  private readonly servicio = inject(RubroService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });

  /** Filtros ya aplicados a la consulta (el texto, después de la espera). */
  private readonly texto = signal('');
  private readonly estado = signal<FiltroEstado>('todos');
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(10);
  private readonly recargas = signal(0);

  protected readonly resultado = signal<PaginaRespuesta<Rubro>>(paginaVacia(10));
  protected readonly cargando = signal(true);
  /** Hasta la primera respuesta se muestra el aviso de carga en lugar de la tabla. */
  protected readonly cargado = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());

  protected readonly hayFiltros = computed(() => this.texto() !== '' || this.estado() !== 'todos');

  private readonly consulta = computed<FiltroRubros & { recarga: number }>(() => ({
    texto: this.texto(),
    activo: this.estado() === 'todos' ? undefined : this.estado() === 'activos',
    pagina: this.pagina(),
    tamanio: this.tamanio(),
    recarga: this.recargas(),
  }));

  constructor() {
    this.filtros.controls.texto.valueChanges
      .pipe(debounceTime(ESPERA_BUSQUEDA_MS), map((t) => t.trim()), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((texto) => {
        this.texto.set(texto);
        this.pagina.set(0);
      });

    this.filtros.controls.estado.valueChanges.pipe(takeUntilDestroyed()).subscribe((estado) => {
      this.estado.set(estado);
      this.pagina.set(0);
    });

    // Cada cambio de filtros o de página pide la página al servidor. switchMap descarta la
    // respuesta de una búsqueda anterior si llega después de la nueva.
    toObservable(this.consulta)
      .pipe(
        tap(() => this.cargando.set(true)),
        switchMap(({ recarga: _recarga, ...filtro }) =>
          this.servicio.buscar(filtro).pipe(
            map((pagina): Resultado => ({ pagina })),
            catchError((error: unknown) => of<Resultado>({ error: aErrorRespuesta(error) })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((respuesta) => {
        if ('pagina' in respuesta) {
          this.resultado.set(respuesta.pagina);
          this.errorCarga.set(null);
          this.cargado.set(true);
        } else {
          this.errorCarga.set(respuesta.error);
        }
        this.cargando.set(false);
      });
  }

  protected reintentar(): void {
    this.recargas.update((n) => n + 1);
  }

  protected limpiarFiltros(): void {
    this.filtros.reset({ texto: '', estado: 'todos' }, { emitEvent: false });
    this.texto.set('');
    this.estado.set('todos');
    this.pagina.set(0);
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }

  /**
   * Responde al interruptor de la columna Activo. Si el backend rechaza el cambio, el interruptor
   * vuelve a su posición (el navegador ya lo movió y el modelo no cambió).
   */
  protected cambiarEstado(rubro: Rubro, interruptor: HTMLInputElement): void {
    const activar = !rubro.activo;
    this.marcarCambiando(rubro.id, true);
    this.servicio.cambiarEstado(rubro.id, activar).subscribe({
      next: (actualizado) => {
        this.resultado.update((pagina) => ({
          ...pagina,
          contenido: pagina.contenido.map((r) => (r.id === actualizado.id ? actualizado : r)),
        }));
        this.marcarCambiando(rubro.id, false);
        this.notificaciones.exito(
          activar ? 'Rubro activado' : 'Rubro inactivado',
          activar
            ? `${actualizado.etiqueta} vuelve a ofrecerse en los contratos.`
            : `${actualizado.etiqueta} ya no se ofrece en contratos nuevos. Los contratos que lo tienen lo conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(rubro.id, false);
        interruptor.checked = rubro.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar el rubro' : 'No se pudo inactivar el rubro',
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
