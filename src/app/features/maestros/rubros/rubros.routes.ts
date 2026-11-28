import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

export const RUTAS_RUBROS: Routes = [
  {
    path: '',
    title: 'Rubros presupuestales' + sufijo,
    loadComponent: () =>
      import('./paginas/rubros-listado/rubros-listado.component').then((m) => m.RubrosListadoComponent),
  },
  {
    path: 'nuevo',
    title: 'Nuevo rubro' + sufijo,
    loadComponent: () =>
      import('./paginas/rubro-formulario/rubro-formulario.component').then((m) => m.RubroFormularioComponent),
  },
  {
    path: ':id/editar',
    title: 'Editar rubro' + sufijo,
    loadComponent: () =>
      import('./paginas/rubro-formulario/rubro-formulario.component').then((m) => m.RubroFormularioComponent),
  },
];
