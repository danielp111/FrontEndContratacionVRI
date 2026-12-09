import { Signal, WritableSignal, computed, signal } from '@angular/core';

/**
 * Paginación en el navegador de una lista que llega completa (maestros pequeños). Las páginas
 * empiezan en 0, como en `app-paginador`. Si los filtros dejan menos páginas, la página visible
 * se ajusta a la última; al cambiar un filtro conviene llamar `reiniciar()` para volver a la primera.
 */
export class PaginacionLocal<T> {
  readonly pagina = signal(0);
  readonly tamanio: WritableSignal<number>;

  /** Página actual, ajustada si la lista quedó con menos páginas. */
  readonly paginaVisible = computed(() => {
    const ultima = Math.max(0, Math.ceil(this.lista().length / this.tamanio()) - 1);
    return Math.min(this.pagina(), ultima);
  });

  readonly visibles = computed(() => {
    const inicio = this.paginaVisible() * this.tamanio();
    return this.lista().slice(inicio, inicio + this.tamanio());
  });

  readonly total = computed(() => this.lista().length);

  constructor(
    private readonly lista: Signal<readonly T[]>,
    tamanioInicial = 10,
  ) {
    this.tamanio = signal(tamanioInicial);
  }

  irA(pagina: number): void {
    this.pagina.set(pagina);
  }

  cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }

  reiniciar(): void {
    this.pagina.set(0);
  }
}
