import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { Dropdown } from 'bootstrap';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { NOMBRE_SISTEMA } from '@core/configuracion/aplicacion';

@Component({
  selector: 'header[appHeader]',
  templateUrl: './header.component.html',
  styleUrl: './header.component.scss',
  host: { class: 'vri-header' },
})
export class HeaderComponent {
  /** Id del offcanvas que abre el botón de menú (pantallas menores a lg). */
  readonly idMenu = input.required<string>();
  /** Si el menú en offcanvas está abierto, para `aria-expanded`. */
  readonly menuAbierto = input(false);
  readonly abrirMenu = output<void>();

  protected readonly nombreSistema = NOMBRE_SISTEMA;
  protected readonly sesion = inject(UsuarioActualService);

  private readonly botonUsuario = viewChild<ElementRef<HTMLButtonElement>>('botonUsuario');

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const boton = this.botonUsuario()?.nativeElement;
      if (boton) {
        const desplegable = Dropdown.getOrCreateInstance(boton);
        destroyRef.onDestroy(() => desplegable.dispose());
      }
    });
  }

  protected cerrarSesion(): void {
    this.sesion.cerrarSesion();
  }
}
