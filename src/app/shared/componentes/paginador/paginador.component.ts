import { Component, computed, input, output } from '@angular/core';

/** Un botón de página, o `null` para los puntos suspensivos entre rangos. */
type ElementoPagina = number | null;

let contador = 0;

/**
 * Paginador con el marcado de Bootstrap (`.pagination`). Las páginas empiezan en 0, igual que
 * `PaginaRespuesta` del backend, así sirve tanto para listas paginadas en el navegador como en la API.
 */
@Component({
  selector: 'app-paginador',
  templateUrl: './paginador.component.html',
  styleUrl: './paginador.component.scss',
})
export class PaginadorComponent {
  /** Página actual, desde 0. */
  readonly pagina = input.required<number>();
  readonly tamanio = input.required<number>();
  readonly totalElementos = input.required<number>();
  /** Nombre en plural de lo que se lista: "Mostrando 1 a 10 de 55 dependencias". */
  readonly etiqueta = input('registros');
  readonly tamanios = input<readonly number[]>([10, 20, 50]);

  readonly paginaCambiada = output<number>();
  readonly tamanioCambiado = output<number>();

  protected readonly idTamanio = `paginador-tamanio-${++contador}`;

  protected readonly totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalElementos() / this.tamanio())),
  );

  protected readonly desde = computed(() =>
    this.totalElementos() === 0 ? 0 : this.pagina() * this.tamanio() + 1,
  );

  protected readonly hasta = computed(() =>
    Math.min((this.pagina() + 1) * this.tamanio(), this.totalElementos()),
  );

  /** Primera, última y hasta dos páginas a cada lado de la actual, con "…" en los saltos. */
  protected readonly elementos = computed<ElementoPagina[]>(() => {
    const total = this.totalPaginas();
    const actual = this.pagina();
    const paginas = new Set<number>([0, total - 1]);
    for (let p = actual - 2; p <= actual + 2; p++) {
      if (p >= 0 && p < total) {
        paginas.add(p);
      }
    }
    const ordenadas = [...paginas].sort((a, b) => a - b);
    const resultado: ElementoPagina[] = [];
    ordenadas.forEach((p, i) => {
      if (i > 0 && p - ordenadas[i - 1] > 1) {
        resultado.push(null);
      }
      resultado.push(p);
    });
    return resultado;
  });

  protected ir(pagina: number): void {
    if (pagina >= 0 && pagina < this.totalPaginas() && pagina !== this.pagina()) {
      this.paginaCambiada.emit(pagina);
    }
  }

  protected cambiarTamanio(valor: string): void {
    this.tamanioCambiado.emit(Number(valor));
  }
}
