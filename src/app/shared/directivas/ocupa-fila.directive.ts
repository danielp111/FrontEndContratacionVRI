import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/**
 * Para la celda única de una fila de tabla («no hay resultados»): ocupa exactamente las columnas
 * visibles del encabezado. Con `table-layout: fixed`, un `colspan` mayor que las columnas visibles
 * (porque algunas se ocultan según el ancho de pantalla o el rol) crea columnas fantasma que le
 * quitan espacio a las de texto y dejan el encabezado más corto que la tabla.
 *
 * Uso: `<td colspan="7" class="sin-resultados" appOcupaFila>`; el `colspan` escrito es el valor
 * inicial y la directiva lo ajusta al pintarse y al cambiar el tamaño de la ventana.
 */
@Directive({ selector: 'td[appOcupaFila]' })
export class OcupaFilaDirective {
  constructor() {
    const celda = inject<ElementRef<HTMLTableCellElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const ajustar = () => {
        const encabezados = celda.closest('table')?.querySelectorAll('thead th') ?? [];
        const visibles = [...encabezados].filter((th) => getComputedStyle(th).display !== 'none').length;
        if (visibles > 0) {
          celda.colSpan = visibles;
        }
      };
      ajustar();
      window.addEventListener('resize', ajustar);
      destroyRef.onDestroy(() => window.removeEventListener('resize', ajustar));
    });
  }
}
