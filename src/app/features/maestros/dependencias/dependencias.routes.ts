import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

export const RUTAS_DEPENDENCIAS: Routes = [
  {
    path: '',
    title: 'Dependencias' + sufijo,
    loadComponent: () =>
      import('./paginas/dependencias-listado/dependencias-listado.component').then(
        (m) => m.DependenciasListadoComponent,
      ),
  },
  {
    path: 'nueva',
    title: 'Nueva dependencia' + sufijo,
    loadComponent: () =>
      import('./paginas/dependencia-formulario/dependencia-formulario.component').then(
        (m) => m.DependenciaFormularioComponent,
      ),
  },
  {
    path: ':id/editar',
    title: 'Editar dependencia' + sufijo,
    loadComponent: () =>
      import('./paginas/dependencia-formulario/dependencia-formulario.component').then(
        (m) => m.DependenciaFormularioComponent,
      ),
  },
];
