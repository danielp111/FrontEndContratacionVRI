import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

/** `/usuarios` (solo ADMIN: la ruta padre tiene `rolGuard('ADMIN')`). */
export const RUTAS_USUARIOS: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./paginas/usuarios-listado/usuarios-listado.component').then((m) => m.UsuariosListadoComponent),
  },
  {
    path: 'nuevo',
    title: 'Nuevo usuario' + sufijo,
    loadComponent: () =>
      import('./paginas/usuario-formulario/usuario-formulario.component').then((m) => m.UsuarioFormularioComponent),
  },
  {
    path: ':id/editar',
    title: 'Editar usuario' + sufijo,
    loadComponent: () =>
      import('./paginas/usuario-formulario/usuario-formulario.component').then((m) => m.UsuarioFormularioComponent),
  },
];
