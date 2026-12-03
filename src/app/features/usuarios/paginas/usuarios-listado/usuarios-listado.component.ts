import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { ETIQUETAS_ROL, Rol } from '@core/modelos/rol';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { Usuario } from '../../modelos/usuario';
import { UsuarioService } from '../../servicios/usuario.service';

export type FiltroEstado = 'todos' | 'activos' | 'inactivos';
export type FiltroRol = 'todos' | Rol;

/**
 * Listado de cuentas del sistema (solo ADMIN). Son pocas: llegan completas y la búsqueda, los filtros
 * y la paginación se hacen en el navegador. El administrador no puede inactivar su propia cuenta.
 */
@Component({
  selector: 'app-usuarios-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, PaginadorComponent, TooltipDirective],
  templateUrl: './usuarios-listado.component.html',
  styleUrl: './usuarios-listado.component.scss',
})
export class UsuariosListadoComponent {
  private readonly servicio = inject(UsuarioService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly usuarioActual = inject(UsuarioActualService).usuario;

  protected readonly etiquetasRol = ETIQUETAS_ROL;

  protected readonly filtros = new FormGroup({
    texto: new FormControl('', { nonNullable: true }),
    rol: new FormControl<FiltroRol>('todos', { nonNullable: true }),
    estado: new FormControl<FiltroEstado>('todos', { nonNullable: true }),
  });
  private readonly valoresFiltro = toSignal(this.filtros.valueChanges, { initialValue: this.filtros.getRawValue() });

  protected readonly usuarios = signal<Usuario[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly cambiando = signal<ReadonlySet<number>>(new Set());
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(10);

  protected readonly filas = computed(() => {
    const { texto = '', rol = 'todos', estado = 'todos' } = this.valoresFiltro();
    const buscado = normalizarParaBusqueda(texto);
    return this.usuarios().filter(
      (u) =>
        (rol === 'todos' || u.rol === rol) &&
        (estado === 'todos' || u.activo === (estado === 'activos')) &&
        (buscado === '' || normalizarParaBusqueda(`${u.nombre} ${u.correo}`).includes(buscado)),
    );
  });

  protected readonly filasPagina = computed(() => {
    const desde = this.pagina() * this.tamanio();
    return this.filas().slice(desde, desde + this.tamanio());
  });

  protected readonly hayFiltros = computed(() => {
    const { texto = '', rol = 'todos', estado = 'todos' } = this.valoresFiltro();
    return texto.trim() !== '' || rol !== 'todos' || estado !== 'todos';
  });

  constructor() {
    this.filtros.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.pagina.set(0));
    this.cargar();
  }

  /** La cuenta con la que se inició la sesión: no se puede inactivar desde aquí. */
  protected esUsted(usuario: Usuario): boolean {
    return usuario.id === this.usuarioActual()?.id;
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listar().subscribe({
      next: (usuarios) => {
        this.usuarios.set(usuarios);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected limpiarFiltros(): void {
    this.filtros.reset({ texto: '', rol: 'todos', estado: 'todos' });
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }

  /** Si el backend rechaza el cambio, el interruptor vuelve a su posición. */
  protected cambiarEstado(usuario: Usuario, interruptor: HTMLInputElement): void {
    const activar = !usuario.activo;
    this.marcarCambiando(usuario.id, true);
    this.servicio.cambiarEstado(usuario.id, activar).subscribe({
      next: (actualizado) => {
        this.usuarios.update((lista) => lista.map((u) => (u.id === actualizado.id ? actualizado : u)));
        this.marcarCambiando(usuario.id, false);
        this.notificaciones.exito(
          activar ? 'Usuario activado' : 'Usuario inactivado',
          activar
            ? `${actualizado.nombre} puede volver a iniciar sesión.`
            : `${actualizado.nombre} ya no puede iniciar sesión. Sus contratos y registros se conservan.`,
        );
      },
      error: (error: unknown) => {
        this.marcarCambiando(usuario.id, false);
        interruptor.checked = usuario.activo;
        this.notificaciones.error(
          activar ? 'No se pudo activar el usuario' : 'No se pudo inactivar el usuario',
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
