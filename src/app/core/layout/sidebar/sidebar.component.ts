import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { MENU_PRINCIPAL } from '../menu';

/**
 * Menú lateral. Se usa como atributo (`<nav appSidebar>`) para que el elemento
 * `nav.vri-sidebar` quede como hijo directo de `.vri-app`, como espera la librería.
 */
@Component({
  selector: 'nav[appSidebar]',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html',
  styleUrl: './sidebar.component.scss',
  host: {
    class: 'vri-sidebar',
    'aria-label': 'Menú principal',
  },
})
export class SidebarComponent {
  protected readonly opciones = MENU_PRINCIPAL;

  /** Falso si el logo oficial aún no está en src/assets/marca/. */
  protected readonly logoDisponible = signal(true);
}
