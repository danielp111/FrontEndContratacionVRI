import { Component, computed, input } from '@angular/core';

import { formatearNumero } from '@shared/utilidades/formato';

import { porcentaje } from '../../modelos/estadistica';

/** Una fila de la tabla: qué se cuenta y cuántos contratos tiene. */
export interface FilaBarra {
  etiqueta: string;
  cantidad: number;
  /** Clase de insignia de estado (`vri-estado--…`) para mostrar la etiqueta como insignia. */
  insignia?: string;
  /** Fila aparte, como "Sin fuente de financiación": texto secundario y barra gris. */
  atenuada?: boolean;
}

/**
 * Conteo como tabla con barras horizontales: la tabla es a la vez la gráfica y su vista accesible
 * (etiqueta, cantidad y porcentaje en texto; la barra es decorativa). Una sola serie y un solo color,
 * así que no lleva leyenda. Las barras se miden contra la fila mayor, o contra `maximo` si la tabla
 * muestra una página de una lista más larga (así no cambian de escala entre páginas).
 */
@Component({
  selector: 'app-tabla-barras',
  templateUrl: './tabla-barras.component.html',
  styleUrl: './tabla-barras.component.scss',
})
export class TablaBarrasComponent {
  readonly filas = input.required<readonly FilaBarra[]>();
  /** Total sobre el que se calcula el porcentaje. */
  readonly total = input.required<number>();
  /** Encabezado de la primera columna ("Fuente", "Estado"…). */
  readonly columna = input.required<string>();
  /** Descripción de la tabla para lectores de pantalla. */
  readonly descripcion = input.required<string>();
  /** Cantidad que llena la barra; si no viene, la de la fila mayor. */
  readonly maximo = input<number | null>(null);

  protected readonly formatearNumero = formatearNumero;
  protected readonly porcentaje = porcentaje;

  private readonly mayor = computed(() =>
    Math.max(1, this.maximo() ?? 0, ...this.filas().map((f) => f.cantidad)),
  );

  /** Ancho de la barra en %, contra la fila mayor o el máximo. */
  protected ancho(cantidad: number): number {
    return (cantidad * 100) / this.mayor();
  }

  protected resumen(f: FilaBarra): string {
    const p = porcentaje(f.cantidad, this.total());
    return `${f.etiqueta}: ${formatearNumero(f.cantidad)} ${f.cantidad === 1 ? 'contrato' : 'contratos'} (${p} %)`;
  }
}
