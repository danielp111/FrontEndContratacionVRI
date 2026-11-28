import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { Offcanvas } from 'bootstrap';
import { filter } from 'rxjs';

import { FooterComponent } from './footer/footer.component';
import { HeaderComponent } from './header/header.component';
import { SidebarComponent } from './sidebar/sidebar.component';

/** Punto de quiebre lg de Bootstrap: desde aquí el sidebar es fijo y no hay offcanvas. */
const CONSULTA_LG = '(min-width: 992px)';

/**
 * Estructura de las pantallas internas: sidebar, header, contenido y footer.
 * Las rutas internas son hijas de este componente; el login queda fuera.
 */
@Component({
  selector: 'app-layout',
  imports: [RouterOutlet, SidebarComponent, HeaderComponent, FooterComponent],
  templateUrl: './layout.component.html',
  styleUrl: './layout.component.scss',
})
export class LayoutComponent {
  protected readonly idMenu = 'menu-principal-movil';
  protected readonly menuAbierto = signal(false);

  private readonly elementoOffcanvas = viewChild.required<ElementRef<HTMLElement>>('offcanvas');
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');
  private offcanvas?: Offcanvas;
  /** Botón que abrió el menú, para devolverle el foco al cerrarlo. */
  private disparador: HTMLElement | null = null;

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const elemento = this.elementoOffcanvas().nativeElement;
      const offcanvas = new Offcanvas(elemento);
      this.offcanvas = offcanvas;

      const alAbrir = () => this.menuAbierto.set(true);
      const alCerrar = () => {
        this.menuAbierto.set(false);
        // Bootstrap solo devuelve el foco cuando abre con data-bs-toggle.
        // offsetParent es null si el botón está oculto (desde lg).
        if (this.disparador?.isConnected && this.disparador.offsetParent !== null) {
          this.disparador.focus();
        }
        this.disparador = null;
      };
      elemento.addEventListener('show.bs.offcanvas', alAbrir);
      elemento.addEventListener('hidden.bs.offcanvas', alCerrar);

      // Si la pantalla crece hasta lg con el menú abierto, se cierra.
      const consultaLg = window.matchMedia(CONSULTA_LG);
      const alCambiarTamano = (evento: MediaQueryListEvent) => evento.matches && offcanvas.hide();
      consultaLg.addEventListener('change', alCambiarTamano);

      destroyRef.onDestroy(() => {
        elemento.removeEventListener('show.bs.offcanvas', alAbrir);
        elemento.removeEventListener('hidden.bs.offcanvas', alCerrar);
        consultaLg.removeEventListener('change', alCambiarTamano);
        offcanvas.dispose();
      });
    });

    // Al elegir una opción del menú en el offcanvas, se cierra.
    inject(Router)
      .events.pipe(
        filter((evento) => evento instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.offcanvas?.hide());
  }

  protected abrirMenu(): void {
    this.disparador = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.offcanvas?.show();
  }

  /** Enlace "Ir al contenido principal": mueve el foco al main sin cambiar la URL. */
  protected irAlContenido(evento: Event): void {
    evento.preventDefault();
    this.contenido().nativeElement.focus();
  }
}
