import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { Dependencia } from '../../modelos/dependencia';
import { DependenciaService } from '../../servicios/dependencia.service';

export type FiltroEstado = 'todas' | 'activas' | 'inactivas';

/**
 * Listado de dependencias. El backend devuelve la lista completa (son pocas, unas 55),
 * así que la búsqueda, el filtro y la paginación se hacen en el navegador.
 */
@Component({
  selector: 'app-dependencias-listado',
  imports: [OcupaFilaDirective, RouterLink, PaginadorComponent, TooltipDirective],
  templateUrl: './dependencias-listado.component.html',
  styleUrl: './dependencias-listado.component.scss',
})
export class DependenciasListadoComponent {
  private readonly servicio = inject(DependenciaService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly dependencias = signal<Dependencia[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  /** Ids con un cambio de estado en curso, para deshabilitar su botón. */
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());

  protected readonly texto = signal('');
  protected readonly estado = signal<FiltroEstado>('todas');
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(10);

  protected readonly filtradas = computed(() => {
    const buscado = normalizarParaBusqueda(this.texto());
    const estado = this.estado();
    return this.dependencias().filter(
      (d) =>
        (estado === 'todas' || d.activo === (estado === 'activas')) &&
        (buscado === '' || normalizarParaBusqueda(d.nombre).includes(buscado)),
    );
  });

  /** Página actual, ajustada si los filtros dejaron menos páginas. */
  protected readonly paginaVisible = computed(() => {
    const ultima = Math.max(0, Math.ceil(this.filtradas().length / this.tamanio()) - 1);
    return Math.min(this.pagina(), ultima);
  });

  protected readonly visibles = computed(() => {
    const inicio = this.paginaVisible() * this.tamanio();
    return this.filtradas().slice(inicio, inicio + this.tamanio());
  });

  protected readonly hayFiltros = computed(() => this.texto().trim() !== '' || this.estado() !== 'todas');

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listar().subscribe({
      next: (lista) => {
        this.dependencias.set(lista);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected buscar(texto: string): void {
    this.texto.set(texto);
    this.pagina.set(0);
  }

  protected filtrarEstado(estado: string): void {
    this.estado.set(estado as FiltroEstado);
    this.pagina.set(0);
  }

  protected limpiarFiltros(): void {
    this.texto.set('');
    this.estado.set('todas');
    this.pagina.set(0);
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }

  /**
   * Responde al interruptor de la columna Activo. Si el backend rechaza el cambio, el interruptor
   * vuelve a su posición: el navegador ya lo movió y el valor del modelo no cambió, así que Angular
   * no lo repintaría solo.
   */
  protected cambiarEstado(dependencia: Dependencia, interruptor: HTMLInputElement): void {
    const activar = !dependencia.activo;
    this.marcarCambiando(dependencia.id, true);
    this.servicio.cambiarEstado(dependencia.id, activar).subscribe({
      next: (actualizada) => {
        this.dependencias.update((lista) => lista.map((d) => (d.id === actualizada.id ? actualizada : d)));
        this.marcarCambiando(dependencia.id, false);
        this.notificaciones.exito(
          activar ? 'Dependencia activada' : 'Dependencia inactivada',
          activar
            ? `${actualizada.nombre} vuelve a aparecer en los formularios.`
            : `${actualizada.nombre} ya no se ofrece en los formularios. Los registros que la tienen la conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(dependencia.id, false);
        interruptor.checked = dependencia.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar la dependencia' : 'No se pudo inactivar la dependencia',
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
