import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

/** `/abogados` (ADMIN y VICERRECTOR; solo ADMIN guarda). "Mis datos" vive en `/mis-datos`. */
export const RUTAS_ABOGADOS: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./paginas/abogados-listado/abogados-listado.component').then((m) => m.AbogadosListadoComponent),
  },
  {
    path: 'nuevo',
    title: 'Nuevo abogado' + sufijo,
    loadComponent: () =>
      import('./paginas/abogado-formulario/abogado-formulario.component').then((m) => m.AbogadoFormularioComponent),
  },
  {
    path: ':id/editar',
    title: 'Abogado' + sufijo,
    loadComponent: () =>
      import('./paginas/abogado-formulario/abogado-formulario.component').then((m) => m.AbogadoFormularioComponent),
  },
];
