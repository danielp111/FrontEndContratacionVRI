import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { AmbitoClase, ClaseContrato, ETIQUETAS_AMBITO } from '../../modelos/clase-contrato';
import { ClaseContratoService } from '../../servicios/clase-contrato.service';

export type FiltroAmbito = 'todos' | AmbitoClase;
export type FiltroEstado = 'todos' | 'activos' | 'inactivos';

/**
 * Listado de clases de contrato y de convenio del SIRECI. Son pocas y llegan completas (ordenadas
 * por ámbito y código), así que el filtro por ámbito, la búsqueda y el estado se aplican en el navegador.
 */
@Component({
  selector: 'app-clases-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, TooltipDirective],
  templateUrl: './clases-listado.component.html',
  styleUrl: './clases-listado.component.scss',
})
export class ClasesListadoComponent {
  private readonly servicio = inject(ClaseContratoService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly etiquetasAmbito = ETIQUETAS_AMBITO;

  protected readonly filtros = new FormGroup({
    ambito: new FormControl<FiltroAmbito>('todos', { nonNullable: true }),
    texto: new FormControl('', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });
  private readonly valoresFiltro = toSignal(this.filtros.valueChanges, { initialValue: this.filtros.getRawValue() });

  protected readonly clases = signal<ClaseContrato[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());

  /** Cuántas clases hay en cada ámbito, para las etiquetas del filtro. */
  protected readonly conteo = computed(() => ({
    todos: this.clases().length,
    CONTRATO: this.clases().filter((c) => c.ambito === 'CONTRATO').length,
    CONVENIO: this.clases().filter((c) => c.ambito === 'CONVENIO').length,
  }));

  protected readonly filtradas = computed(() => {
    const { ambito = 'todos', texto = '', estado = 'todos' } = this.valoresFiltro();
    const buscado = normalizarParaBusqueda(texto);
    return this.clases().filter(
      (c) =>
        (ambito === 'todos' || c.ambito === ambito) &&
        (estado === 'todos' || c.activo === (estado === 'activos')) &&
        (buscado === '' || normalizarParaBusqueda(c.etiqueta).includes(buscado)),
    );
  });

  /** El ámbito no cuenta: es la vista elegida, no un filtro que haya que limpiar. */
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
        this.clases.set(lista);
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
  protected cambiarEstado(clase: ClaseContrato, interruptor: HTMLInputElement): void {
    const activar = !clase.activo;
    this.marcarCambiando(clase.id, true);
    this.servicio.cambiarEstado(clase.id, activar).subscribe({
      next: (actualizada) => {
        this.clases.update((lista) => lista.map((c) => (c.id === actualizada.id ? actualizada : c)));
        this.marcarCambiando(clase.id, false);
        this.notificaciones.exito(
          activar ? 'Clase activada' : 'Clase inactivada',
          activar
            ? `${actualizada.etiqueta} vuelve a ofrecerse en los contratos.`
            : `${actualizada.etiqueta} ya no se ofrece en contratos nuevos. Los contratos que la tienen la conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(clase.id, false);
        interruptor.checked = clase.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar la clase' : 'No se pudo inactivar la clase',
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
