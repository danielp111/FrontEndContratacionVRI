import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

/** `/terceros`: listado, creación y edición (natural o jurídica en el mismo formulario). */
export const RUTAS_TERCEROS: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./paginas/terceros-listado/terceros-listado.component').then((m) => m.TercerosListadoComponent),
  },
  {
    path: 'nuevo',
    title: 'Nuevo tercero' + sufijo,
    loadComponent: () =>
      import('./paginas/tercero-formulario/tercero-formulario.component').then((m) => m.TerceroFormularioComponent),
  },
  {
    path: ':id/editar',
    title: 'Tercero' + sufijo,
    loadComponent: () =>
      import('./paginas/tercero-formulario/tercero-formulario.component').then((m) => m.TerceroFormularioComponent),
  },
];
