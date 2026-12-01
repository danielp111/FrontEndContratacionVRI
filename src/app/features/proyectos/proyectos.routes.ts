import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

/** `/proyectos`: listado, creación y edición. */
export const RUTAS_PROYECTOS: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./paginas/proyectos-listado/proyectos-listado.component').then((m) => m.ProyectosListadoComponent),
  },
  {
    path: 'nuevo',
    title: 'Nuevo proyecto' + sufijo,
    loadComponent: () =>
      import('./paginas/proyecto-formulario/proyecto-formulario.component').then((m) => m.ProyectoFormularioComponent),
  },
  {
    path: ':idProyecto/editar',
    title: 'Proyecto' + sufijo,
    loadComponent: () =>
      import('./paginas/proyecto-formulario/proyecto-formulario.component').then((m) => m.ProyectoFormularioComponent),
  },
];
