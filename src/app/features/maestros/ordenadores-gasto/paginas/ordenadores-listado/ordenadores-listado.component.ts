import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { hoyIso } from '@features/terceros/modelos/tercero';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import {
  ETIQUETAS_SITUACION,
  OrdenadorGasto,
  Situacion,
  cubreFecha,
  formatearFecha,
  situacion,
  textoPeriodo,
} from '../../modelos/ordenador-gasto';
import { OrdenadorGastoService } from '../../servicios/ordenador-gasto.service';

export type FiltroEstado = 'todos' | 'vigentes' | 'activos' | 'inactivos';

/**
 * Listado de periodos de ordenadores del gasto. Son pocos: llegan completos y la búsqueda y los
 * filtros se hacen en el navegador. "Pueden firmar el" muestra quién firmaba en una fecha (la misma
 * consulta que hará el contrato con su fecha de suscripción).
 */
@Component({
  selector: 'app-ordenadores-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, PaginadorComponent, TooltipDirective],
  templateUrl: './ordenadores-listado.component.html',
  styleUrl: './ordenadores-listado.component.scss',
})
export class OrdenadoresListadoComponent {
  private readonly servicio = inject(OrdenadorGastoService);
  private readonly notificaciones = inject(NotificacionService);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly etiquetasSituacion = ETIQUETAS_SITUACION;
  protected readonly textoPeriodo = textoPeriodo;
  protected readonly formatearFecha = formatearFecha;
  private readonly hoy = hoyIso();

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
    fecha: new FormControl('', { nonNullable: true }),
  });
  private readonly valoresFiltro = toSignal(this.filtros.valueChanges, { initialValue: this.filtros.getRawValue() });

  protected readonly ordenadores = signal<OrdenadorGasto[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());
  /** Página actual (desde 0) y filas por página: la paginación se hace en el navegador. */
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(10);

  /** Fecha elegida en "Pueden firmar el", o null. */
  protected readonly fecha = computed(() => this.valoresFiltro().fecha || null);

  protected readonly filas = computed(() => {
    const { texto = '', estado = 'todos' } = this.valoresFiltro();
    const fecha = this.fecha();
    const buscado = normalizarParaBusqueda(texto);
    return this.ordenadores()
      .filter(
        (o) =>
          (estado === 'todos' ||
            (estado === 'vigentes' && cubreFecha(o, this.hoy)) ||
            (estado === 'activos' && o.activo) ||
            (estado === 'inactivos' && !o.activo)) &&
          (fecha === null || cubreFecha(o, fecha)) &&
          (buscado === '' || normalizarParaBusqueda(`${o.nombre} ${o.cedula} ${o.cargo}`).includes(buscado)),
      )
      .map((o) => ({ ordenador: o, situacion: situacion(o, this.hoy) as Situacion }));
  });

  /** Filas de la página actual. */
  protected readonly filasPagina = computed(() => {
    const desde = this.pagina() * this.tamanio();
    return this.filas().slice(desde, desde + this.tamanio());
  });

  protected readonly hayFiltros = computed(() => {
    const { texto = '', estado = 'todos', fecha = '' } = this.valoresFiltro();
    return texto.trim() !== '' || estado !== 'todos' || fecha !== '';
  });

  constructor() {
    // Al cambiar un filtro, se vuelve a la primera página.
    this.filtros.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.pagina.set(0));
    this.cargar();
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listar().subscribe({
      next: (ordenadores) => {
        this.ordenadores.set(ordenadores);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected limpiarFiltros(): void {
    this.filtros.reset({ texto: '', estado: 'todos', fecha: '' });
  }

  /**
   * Responde al interruptor de la columna Activo. Activar falla (409) si el periodo se cruza con otro
   * activo de la misma persona y cargo; entonces el interruptor vuelve a su posición.
   */
  protected cambiarEstado(ordenador: OrdenadorGasto, interruptor: HTMLInputElement): void {
    const activar = !ordenador.activo;
    this.marcarCambiando(ordenador.id, true);
    this.servicio.cambiarEstado(ordenador.id, activar).subscribe({
      next: (actualizado) => {
        this.ordenadores.update((lista) => lista.map((o) => (o.id === actualizado.id ? actualizado : o)));
        this.marcarCambiando(ordenador.id, false);
        this.notificaciones.exito(
          activar ? 'Periodo activado' : 'Periodo inactivado',
          activar
            ? `${actualizado.etiqueta} se vuelve a ofrecer en los contratos de su periodo.`
            : `${actualizado.etiqueta} ya no se ofrece en contratos nuevos. Los contratos que lo tienen lo conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(ordenador.id, false);
        interruptor.checked = ordenador.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar el periodo' : 'No se pudo inactivar el periodo',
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
