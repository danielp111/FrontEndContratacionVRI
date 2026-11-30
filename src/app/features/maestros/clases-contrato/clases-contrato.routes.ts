import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

/** Ruta /catalogos/clases-contrato: clases SIRECI de contratos y convenios. */
export const RUTAS_CLASES_CONTRATO: Routes = [
  {
    path: '',
    title: 'Clases de contrato' + sufijo,
    loadComponent: () =>
      import('./paginas/clases-listado/clases-listado.component').then((m) => m.ClasesListadoComponent),
  },
  {
    path: 'nueva',
    title: 'Nueva clase de contrato' + sufijo,
    loadComponent: () =>
      import('./paginas/clase-formulario/clase-formulario.component').then((m) => m.ClaseFormularioComponent),
  },
  {
    path: ':id/editar',
    title: 'Editar clase de contrato' + sufijo,
    loadComponent: () =>
      import('./paginas/clase-formulario/clase-formulario.component').then((m) => m.ClaseFormularioComponent),
  },
];
