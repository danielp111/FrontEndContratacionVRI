import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

/** Ruta /catalogos/tipos-contrato. */
export const RUTAS_TIPOS_CONTRATO: Routes = [
  {
    path: '',
    title: 'Tipos de contrato' + sufijo,
    loadComponent: () =>
      import('./paginas/tipos-listado/tipos-listado.component').then((m) => m.TiposListadoComponent),
  },
  {
    path: 'nuevo',
    title: 'Nuevo tipo de contrato' + sufijo,
    loadComponent: () =>
      import('./paginas/tipo-formulario/tipo-formulario.component').then((m) => m.TipoFormularioComponent),
  },
  {
    path: ':id/editar',
    title: 'Editar tipo de contrato' + sufijo,
    loadComponent: () =>
      import('./paginas/tipo-formulario/tipo-formulario.component').then((m) => m.TipoFormularioComponent),
  },
];

/** Ruta /catalogos/series-documentales. */
export const RUTAS_SERIES_DOCUMENTALES: Routes = [
  {
    path: '',
    title: 'Series documentales' + sufijo,
    loadComponent: () =>
      import('./paginas/series-listado/series-listado.component').then((m) => m.SeriesListadoComponent),
  },
  {
    path: 'nueva',
    title: 'Nueva serie documental' + sufijo,
    loadComponent: () =>
      import('./paginas/serie-formulario/serie-formulario.component').then((m) => m.SerieFormularioComponent),
  },
  {
    path: ':id/editar',
    title: 'Editar serie documental' + sufijo,
    loadComponent: () =>
      import('./paginas/serie-formulario/serie-formulario.component').then((m) => m.SerieFormularioComponent),
  },
];
