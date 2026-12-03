import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { Abogado, ETIQUETAS_VINCULACION, TipoVinculacion, nombreCompleto } from '../../modelos/abogado';
import { AbogadoService } from '../../servicios/abogado.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';

/**
 * Listado de abogados (ADMIN y VICERRECTOR). Son pocos: llegan completos y la búsqueda, los filtros
 * y la paginación se hacen en el navegador. Solo ADMIN crea, edita o cambia el estado.
 */
@Component({
  selector: 'app-abogados-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, PaginadorComponent, TooltipDirective],
  templateUrl: './abogados-listado.component.html',
  styleUrl: './abogados-listado.component.scss',
})
export class AbogadosListadoComponent {
  private readonly servicio = inject(AbogadoService);
  private readonly notificaciones = inject(NotificacionService);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly etiquetasVinculacion = ETIQUETAS_VINCULACION;
  protected readonly nombreCompleto = nombreCompleto;

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    vinculacion: new FormControl<'todas' | TipoVinculacion>('todas', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });
  private readonly valoresFiltro = toSignal(this.filtros.valueChanges, { initialValue: this.filtros.getRawValue() });

  protected readonly abogados = signal<Abogado[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(10);

  protected readonly filas = computed(() => {
    const { texto = '', vinculacion = 'todas', estado = 'todos' } = this.valoresFiltro();
    const buscado = normalizarParaBusqueda(texto);
    return this.abogados().filter(
      (a) =>
        (vinculacion === 'todas' || a.tipoVinculacion === vinculacion) &&
        (estado === 'todos' || a.activo === (estado === 'activos')) &&
        (buscado === '' ||
          normalizarParaBusqueda(`${a.nombres} ${a.apellidos} ${a.numeroDocumento} ${a.usuarioCorreo}`).includes(buscado)),
    );
  });

  protected readonly filasPagina = computed(() => {
    const desde = this.pagina() * this.tamanio();
    return this.filas().slice(desde, desde + this.tamanio());
  });

  protected readonly hayFiltros = computed(() => {
    const { texto = '', vinculacion = 'todas', estado = 'todos' } = this.valoresFiltro();
    return texto.trim() !== '' || vinculacion !== 'todas' || estado !== 'todos';
  });

  constructor() {
    this.filtros.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.pagina.set(0));
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listar().subscribe({
      next: (abogados) => {
        this.abogados.set(abogados);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected limpiarFiltros(): void {
    this.filtros.reset({ texto: '', vinculacion: 'todas', estado: 'todos' });
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }

  protected cambiarEstado(abogado: Abogado, interruptor: HTMLInputElement): void {
    const activar = !abogado.activo;
    this.marcarCambiando(abogado.id, true);
    this.servicio.cambiarEstado(abogado.id, activar).subscribe({
      next: (actualizado) => {
        this.abogados.update((lista) => lista.map((a) => (a.id === actualizado.id ? actualizado : a)));
        this.marcarCambiando(abogado.id, false);
        this.notificaciones.exito(
          activar ? 'Abogado activado' : 'Abogado inactivado',
          activar
            ? `${nombreCompleto(actualizado)} se puede volver a asignar como responsable de contratos.`
            : `${nombreCompleto(actualizado)} ya no se puede asignar a contratos nuevos. Sus contratos se conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(abogado.id, false);
        interruptor.checked = abogado.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar el abogado' : 'No se pudo inactivar el abogado',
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
