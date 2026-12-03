import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { PaginaRespuesta, paginaVacia } from '@core/modelos/pagina-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import {
  ETIQUETAS_NATURALEZA,
  FiltroTerceros,
  Naturaleza,
  TerceroResumen,
  documentoConDv,
  separarBusqueda,
} from '../../modelos/tercero';
import { TerceroService } from '../../servicios/tercero.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';
export type FiltroNaturaleza = 'todas' | Naturaleza;

/** Espera tras la última tecla antes de buscar, para no pedir una página por cada letra. */
export const ESPERA_BUSQUEDA_MS = 300;

type Resultado = { pagina: PaginaRespuesta<TerceroResumen> } | { error: ErrorRespuesta };

/**
 * Listado de terceros con búsqueda, filtros y paginación en el servidor (`GET /api/terceros`),
 * ordenado por nombre. Solo ADMIN crea, edita o cambia el estado; los demás roles consultan.
 */
@Component({
  selector: 'app-terceros-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, PaginadorComponent, TooltipDirective],
  templateUrl: './terceros-listado.component.html',
  styleUrl: './terceros-listado.component.scss',
})
export class TercerosListadoComponent {
  private readonly servicio = inject(TerceroService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly usuario = inject(UsuarioActualService);
  /** Editar y cambiar el estado: solo ADMIN. */
  protected readonly esAdmin = this.usuario.esAdmin;
  /** Crear: ADMIN y ABOGADO. */
  protected readonly puedeCrear = this.usuario.puedeCrearProyectosYTerceros;

  protected readonly etiquetasNaturaleza = ETIQUETAS_NATURALEZA;
  protected readonly documento = (t: TerceroResumen) => documentoConDv(t.numeroDocumento, t.dv);

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    naturaleza: new FormControl<FiltroNaturaleza>('todas', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });

  /** Filtros ya aplicados a la consulta (el texto, después de la espera). */
  private readonly texto = signal('');
  private readonly naturaleza = signal<FiltroNaturaleza>('todas');
  private readonly estado = signal<FiltroEstado>('todos');
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(20);
  private readonly recargas = signal(0);

  protected readonly resultado = signal<PaginaRespuesta<TerceroResumen>>(paginaVacia(20));
  protected readonly cargando = signal(true);
  /** Hasta la primera respuesta se muestra el aviso de carga en lugar de la tabla. */
  protected readonly cargado = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());

  protected readonly hayFiltros = computed(
    () => this.texto() !== '' || this.naturaleza() !== 'todas' || this.estado() !== 'todos',
  );

  private readonly consulta = computed<FiltroTerceros & { recarga: number }>(() => ({
    ...separarBusqueda(this.texto()),
    naturaleza: this.naturaleza() === 'todas' ? undefined : (this.naturaleza() as Naturaleza),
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

    this.filtros.controls.naturaleza.valueChanges.pipe(takeUntilDestroyed()).subscribe((naturaleza) => {
      this.naturaleza.set(naturaleza);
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
    this.filtros.reset({ texto: '', naturaleza: 'todas', estado: 'todos' }, { emitEvent: false });
    this.texto.set('');
    this.naturaleza.set('todas');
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
  protected cambiarEstado(tercero: TerceroResumen, interruptor: HTMLInputElement): void {
    const activar = !tercero.activo;
    this.marcarCambiando(tercero.id, true);
    this.servicio.cambiarEstado(tercero.id, activar).subscribe({
      next: (actualizado) => {
        this.resultado.update((pagina) => ({
          ...pagina,
          contenido: pagina.contenido.map((t) => (t.id === actualizado.id ? { ...t, activo: actualizado.activo } : t)),
        }));
        this.marcarCambiando(tercero.id, false);
        this.notificaciones.exito(
          activar ? 'Tercero activado' : 'Tercero inactivado',
          activar
            ? `${actualizado.nombreCompleto} se puede volver a asignar en los contratos.`
            : `${actualizado.nombreCompleto} ya no se puede asignar en contratos nuevos. Los contratos que lo tienen lo conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(tercero.id, false);
        interruptor.checked = tercero.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar el tercero' : 'No se pudo inactivar el tercero',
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
