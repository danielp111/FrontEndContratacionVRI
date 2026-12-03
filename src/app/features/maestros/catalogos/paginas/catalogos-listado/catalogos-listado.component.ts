import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { CATALOGOS_DEL_SISTEMA, Catalogo, esCatalogoDelSistema } from '../../modelos/catalogo';
import { CatalogoService } from '../../servicios/catalogo.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';

/**
 * Listado de catálogos (listas cortas como tipo de identificación o aseguradora). Son pocos y
 * llegan completos, así que la búsqueda y el filtro se hacen en el navegador, sin paginación.
 */
@Component({
  selector: 'app-catalogos-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, TooltipDirective],
  templateUrl: './catalogos-listado.component.html',
  styleUrl: './catalogos-listado.component.scss',
})
export class CatalogosListadoComponent {
  private readonly servicio = inject(CatalogoService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });
  private readonly valoresFiltro = toSignal(this.filtros.valueChanges, { initialValue: this.filtros.getRawValue() });

  protected readonly catalogos = signal<Catalogo[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<string>>(new Set());

  protected readonly esDelSistema = esCatalogoDelSistema;

  protected readonly filtrados = computed(() => {
    const buscado = normalizarParaBusqueda(this.valoresFiltro().texto ?? '');
    const estado = this.valoresFiltro().estado ?? 'todos';
    return this.catalogos().filter(
      (c) =>
        (estado === 'todos' || c.activo === (estado === 'activos')) &&
        (buscado === '' ||
          normalizarParaBusqueda(`${c.codigo} ${c.nombre} ${c.descripcion ?? ''}`).includes(buscado)),
    );
  });

  protected readonly hayFiltros = computed(
    () => (this.valoresFiltro().texto ?? '').trim() !== '' || this.valoresFiltro().estado !== 'todos',
  );

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listar().subscribe({
      next: (lista) => {
        this.catalogos.set(lista);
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

  /**
   * Responde al interruptor de la columna Activo. Si el backend rechaza el cambio, el interruptor
   * vuelve a su posición. Inactivar un catálogo que usa el programa se avisa como advertencia.
   */
  protected cambiarEstado(catalogo: Catalogo, interruptor: HTMLInputElement): void {
    const activar = !catalogo.activo;
    this.marcarCambiando(catalogo.codigo, true);
    this.servicio.cambiarEstado(catalogo.codigo, activar).subscribe({
      next: (actualizado) => {
        this.catalogos.update((lista) => lista.map((c) => (c.codigo === actualizado.codigo ? actualizado : c)));
        this.marcarCambiando(catalogo.codigo, false);
        if (activar) {
          this.notificaciones.exito('Lista activada', `${actualizado.nombre} vuelve a ofrecerse en los formularios.`);
        } else if (esCatalogoDelSistema(actualizado.codigo)) {
          this.notificaciones.advertencia(
            'Lista inactivada',
            `Los selectores de ${actualizado.nombre} quedarán vacíos en ${CATALOGOS_DEL_SISTEMA[actualizado.codigo]}. ` +
              'Actívela de nuevo si no era su intención.',
          );
        } else {
          this.notificaciones.exito('Lista inactivada', `${actualizado.nombre} ya no se ofrece en los formularios.`);
        }
      },
      error: (error: unknown) => {
        this.marcarCambiando(catalogo.codigo, false);
        interruptor.checked = catalogo.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar la lista' : 'No se pudo inactivar la lista',
          aErrorRespuesta(error).mensaje,
        );
      },
    });
  }

  private marcarCambiando(codigo: string, enCurso: boolean): void {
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
