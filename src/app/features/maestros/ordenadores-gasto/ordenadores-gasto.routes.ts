import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

/** Ruta /catalogos/ordenadores-gasto. */
export const RUTAS_ORDENADORES_GASTO: Routes = [
  {
    path: '',
    title: 'Ordenadores del gasto' + sufijo,
    loadComponent: () =>
      import('./paginas/ordenadores-listado/ordenadores-listado.component').then((m) => m.OrdenadoresListadoComponent),
  },
  {
    path: 'nuevo',
    title: 'Nuevo periodo de ordenador del gasto' + sufijo,
    loadComponent: () =>
      import('./paginas/ordenador-formulario/ordenador-formulario.component').then((m) => m.OrdenadorFormularioComponent),
  },
  {
    path: ':id/editar',
    title: 'Periodo de ordenador del gasto' + sufijo,
    loadComponent: () =>
      import('./paginas/ordenador-formulario/ordenador-formulario.component').then((m) => m.OrdenadorFormularioComponent),
  },
];
