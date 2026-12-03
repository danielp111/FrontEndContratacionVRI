import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { CATALOGOS_DEL_SISTEMA, Catalogo, CatalogoItem } from '../../modelos/catalogo';
import { CatalogoService } from '../../servicios/catalogo.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';

/**
 * Opciones (ítems) de una lista: `/catalogos/listas/:codigo`. El backend las devuelve todas, en el
 * orden de los selectores (orden y luego nombre); la búsqueda y el filtro se hacen en el navegador.
 */
@Component({
  selector: 'app-catalogo-items',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, TooltipDirective],
  templateUrl: './catalogo-items.component.html',
  styleUrl: './catalogo-items.component.scss',
})
export class CatalogoItemsComponent implements OnInit {
  /** Parámetro `:codigo` de la ruta. */
  readonly codigo = input.required<string>();

  private readonly servicio = inject(CatalogoService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });
  private readonly valoresFiltro = toSignal(this.filtros.valueChanges, { initialValue: this.filtros.getRawValue() });

  protected readonly catalogo = signal<Catalogo | null>(null);
  protected readonly items = signal<CatalogoItem[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());

  /** Pantallas que usan la lista, si es una de las que conoce el programa. */
  protected readonly usadaEn = computed(() => {
    const c = this.catalogo();
    return c ? (CATALOGOS_DEL_SISTEMA[c.codigo] ?? null) : null;
  });

  protected readonly filtrados = computed(() => {
    const buscado = normalizarParaBusqueda(this.valoresFiltro().texto ?? '');
    const estado = this.valoresFiltro().estado ?? 'todos';
    return this.items().filter(
      (i) =>
        (estado === 'todos' || i.activo === (estado === 'activos')) &&
        (buscado === '' || normalizarParaBusqueda(`${i.codigo} ${i.etiqueta}`).includes(buscado)),
    );
  });

  protected readonly hayFiltros = computed(
    () => (this.valoresFiltro().texto ?? '').trim() !== '' || this.valoresFiltro().estado !== 'todos',
  );

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    forkJoin({
      catalogo: this.servicio.consultar(this.codigo()),
      items: this.servicio.listarItems(this.codigo()),
    }).subscribe({
      next: ({ catalogo, items }) => {
        this.catalogo.set(catalogo);
        this.items.set(items);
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
  protected cambiarEstado(item: CatalogoItem, interruptor: HTMLInputElement): void {
    const activar = !item.activo;
    this.marcarCambiando(item.id, true);
    this.servicio.cambiarEstadoItem(this.codigo(), item.id, activar).subscribe({
      next: (actualizado) => {
        this.items.update((lista) => lista.map((i) => (i.id === actualizado.id ? actualizado : i)));
        this.marcarCambiando(item.id, false);
        this.notificaciones.exito(
          activar ? 'Opción activada' : 'Opción inactivada',
          activar
            ? `${actualizado.etiqueta} vuelve a ofrecerse en los formularios.`
            : `${actualizado.etiqueta} ya no se ofrece en formularios nuevos. Los registros que la tienen la conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(item.id, false);
        interruptor.checked = item.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar la opción' : 'No se pudo inactivar la opción',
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
