import { Component, DestroyRef, afterNextRender, inject, input, signal } from '@angular/core';

/** Fotografía del carrusel. Son decorativas: no llevan texto alternativo. */
export interface FotoCarrusel {
  src: string;
  /** Punto de enfoque al recortar con object-fit: cover (por defecto, el centro). */
  enfoque?: string;
}

export const FOTOS_LOGIN: readonly FotoCarrusel[] = [
  { src: 'assets/img/login/investigacion-1.webp', enfoque: 'center 40%' },
  { src: 'assets/img/login/investigacion-2.webp', enfoque: 'center 35%' },
  { src: 'assets/img/login/investigacion-3.webp', enfoque: 'center 40%' },
];

/** Tiempo que dura cada foto antes de pasar a la siguiente. */
export const INTERVALO_CARRUSEL_MS = 3000;

/**
 * Carrusel de fotografías institucionales del login: cambia solo, con un fundido, y sin flechas
 * ni indicadores.
 *
 * Accesibilidad (WCAG 2.2.2, "Pausar, detener, ocultar"): tiene un botón para pausarlo, se detiene
 * mientras el puntero está encima y no rota si el sistema pide reducir el movimiento.
 */
@Component({
  selector: 'app-login-carrusel',
  templateUrl: './login-carrusel.component.html',
  styleUrl: './login-carrusel.component.scss',
})
export class LoginCarruselComponent {
  readonly fotos = input<readonly FotoCarrusel[]>(FOTOS_LOGIN);
  readonly intervalo = input(INTERVALO_CARRUSEL_MS);

  protected readonly actual = signal(0);
  /** Pausado con el botón (decisión del usuario). */
  protected readonly pausado = signal(false);
  /** Detenido mientras el puntero está encima. */
  private readonly encima = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        this.pausado.set(true);
      }
      const temporizador = setInterval(() => this.avanzar(), this.intervalo());
      destroyRef.onDestroy(() => clearInterval(temporizador));
    });
  }

  protected alternarPausa(): void {
    this.pausado.update((p) => !p);
  }

  protected marcarEncima(encima: boolean): void {
    this.encima.set(encima);
  }

  private avanzar(): void {
    if (this.pausado() || this.encima() || document.hidden || this.fotos().length < 2) {
      return;
    }
    this.actual.update((i) => (i + 1) % this.fotos().length);
  }
}
