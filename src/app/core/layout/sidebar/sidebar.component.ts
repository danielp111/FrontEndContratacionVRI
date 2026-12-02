import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';

import { MENU_PRINCIPAL, OpcionMenu, menuParaRol } from '../menu';

let contador = 0;

/**
 * Menú lateral. Se usa como atributo (`<nav appSidebar>`) para que el elemento
 * `nav.vri-sidebar` quede como hijo directo de `.vri-app`, como espera la librería.
 * Las opciones con `hijos` son grupos que se despliegan; el grupo de la ruta actual se abre solo.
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
  private readonly usuario = inject(UsuarioActualService).usuario;
  /** Opciones que ve el rol del usuario. */
  protected readonly opciones = computed(() => menuParaRol(MENU_PRINCIPAL, this.usuario()?.rol ?? null));

  /** Falso si el logo oficial aún no está en src/assets/marca/. */
  protected readonly logoDisponible = signal(true);

  /** Prefijo de ids: el sidebar aparece dos veces (fijo y en el offcanvas). */
  protected readonly prefijoId = `menu-${++contador}`;

  /** Rutas de los grupos desplegados. */
  protected readonly abiertos = signal<ReadonlySet<string>>(new Set());

  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((evento) => evento instanceof NavigationEnd),
      map((evento) => evento.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  constructor() {
    // Al llegar a una ruta de un grupo, el grupo se despliega para mostrar dónde está el usuario.
    // Solo depende de la URL: si el usuario pliega el grupo, no se vuelve a abrir hasta que navegue.
    effect(() => {
      const url = this.url();
      const activo = this.opciones().find((o) => o.hijos && this.contieneUrl(o, url));
      untracked(() => {
        if (activo && !this.abiertos().has(activo.ruta)) {
          this.abiertos.update((actual) => new Set(actual).add(activo.ruta));
        }
      });
    });
  }

  protected estaAbierto(grupo: OpcionMenu): boolean {
    return this.abiertos().has(grupo.ruta);
  }

  /** El grupo contiene la página actual (se resalta si está plegado). */
  protected grupoActivo(grupo: OpcionMenu): boolean {
    return this.contieneUrl(grupo, this.url());
  }

  protected alternar(grupo: OpcionMenu): void {
    this.abiertos.update((actual) => {
      const nuevo = new Set(actual);
      if (nuevo.has(grupo.ruta)) {
        nuevo.delete(grupo.ruta);
      } else {
        nuevo.add(grupo.ruta);
      }
      return nuevo;
    });
  }

  protected idSubmenu(grupo: OpcionMenu): string {
    return `${this.prefijoId}${grupo.ruta.replaceAll('/', '-')}`;
  }

  private contieneUrl(grupo: OpcionMenu, url: string): boolean {
    const ruta = url.split(/[?#]/)[0];
    return ruta === grupo.ruta || ruta.startsWith(grupo.ruta + '/');
  }
}
