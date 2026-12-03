import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, merge, of, switchMap, tap } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { PaginaRespuesta, paginaVacia } from '@core/modelos/pagina-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { FiltroProyectos, Proyecto, separarBusquedaProyecto } from '../../modelos/proyecto';
import { ProyectoService } from '../../servicios/proyecto.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';

/** Espera tras la última tecla antes de buscar, para no pedir una página por cada letra. */
export const ESPERA_BUSQUEDA_MS = 300;

type Resultado = { pagina: PaginaRespuesta<Proyecto> } | { error: ErrorRespuesta };

/**
 * Listado de proyectos con búsqueda, filtros y paginación en el servidor (`GET /api/proyectos`),
 * ordenado por código. ADMIN y ABOGADO crean; solo ADMIN edita o cambia el estado.
 */
@Component({
  selector: 'app-proyectos-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, PaginadorComponent, TooltipDirective],
  templateUrl: './proyectos-listado.component.html',
  styleUrl: './proyectos-listado.component.scss',
})
export class ProyectosListadoComponent {
  private readonly servicio = inject(ProyectoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly usuario = inject(UsuarioActualService);
  /** Editar y cambiar el estado: solo ADMIN. */
  protected readonly esAdmin = this.usuario.esAdmin;
  /** Crear: ADMIN y ABOGADO. */
  protected readonly puedeCrear = this.usuario.puedeCrearProyectosYTerceros;

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    director: new FormControl('', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });

  /** Filtros ya aplicados a la consulta (los textos, después de la espera). */
  private readonly texto = signal('');
  private readonly director = signal('');
  private readonly estado = signal<FiltroEstado>('todos');
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(10);
  private readonly recargas = signal(0);

  protected readonly resultado = signal<PaginaRespuesta<Proyecto>>(paginaVacia(10));
  protected readonly cargando = signal(true);
  /** Hasta la primera respuesta se muestra el aviso de carga en lugar de la tabla. */
  protected readonly cargado = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());

  protected readonly hayFiltros = computed(
    () => this.texto() !== '' || this.director() !== '' || this.estado() !== 'todos',
  );

  private readonly consulta = computed<FiltroProyectos & { recarga: number }>(() => ({
    ...separarBusquedaProyecto(this.texto()),
    director: this.director() || undefined,
    activo: this.estado() === 'todos' ? undefined : this.estado() === 'activos',
    pagina: this.pagina(),
    tamanio: this.tamanio(),
    recarga: this.recargas(),
  }));

  constructor() {
    const { texto, director, estado } = this.filtros.controls;
    const conEspera = (control: FormControl<string>) =>
      control.valueChanges.pipe(debounceTime(ESPERA_BUSQUEDA_MS), map((t) => t.trim()), distinctUntilChanged());

    merge(
      conEspera(texto).pipe(map((valor) => () => this.texto.set(valor))),
      conEspera(director).pipe(map((valor) => () => this.director.set(valor))),
      estado.valueChanges.pipe(map((valor) => () => this.estado.set(valor))),
    )
      .pipe(takeUntilDestroyed())
      .subscribe((aplicar) => {
        aplicar();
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
    this.filtros.reset({ texto: '', director: '', estado: 'todos' }, { emitEvent: false });
    this.texto.set('');
    this.director.set('');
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
  protected cambiarEstado(proyecto: Proyecto, interruptor: HTMLInputElement): void {
    const activar = !proyecto.activo;
    const codigo = proyecto.idProyecto;
    this.marcarCambiando(codigo, true);
    this.servicio.cambiarEstado(codigo, activar).subscribe({
      next: (actualizado) => {
        this.resultado.update((pagina) => ({
          ...pagina,
          contenido: pagina.contenido.map((p) => (p.idProyecto === codigo ? actualizado : p)),
        }));
        this.marcarCambiando(codigo, false);
        this.notificaciones.exito(
          activar ? 'Proyecto activado' : 'Proyecto inactivado',
          activar
            ? `El proyecto ${codigo} vuelve a ofrecerse en los contratos.`
            : `El proyecto ${codigo} ya no se ofrece en contratos nuevos. Los contratos que lo tienen lo conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(codigo, false);
        interruptor.checked = proyecto.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar el proyecto' : 'No se pudo inactivar el proyecto',
          aErrorRespuesta(error).mensaje,
        );
      },
    });
  }

  private marcarCambiando(codigo: number, enCurso: boolean): void {
    this.cambiando.update((actual) => {
      const nuevo = new Set(actual);
      if (enCurso) {
        nuevo.add(codigo);
      } else {
        nuevo.delete(codigo);
      }
      return nuevo;
    });
  }
}
