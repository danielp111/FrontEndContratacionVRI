import { Routes } from '@angular/router';

import { rolGuard } from '@core/guardias/rol.guard';
import { sesionGuard, sinSesionGuard } from '@core/guardias/sesion.guard';
import { LayoutComponent } from '@core/layout/layout.component';

const sufijo = ' · Contratación VRI';

export const routes: Routes = [
  // Fuera del layout: la pantalla de inicio de sesión no lleva sidebar ni header.
  {
    path: 'login',
    title: 'Iniciar sesión' + sufijo,
    canActivate: [sinSesionGuard],
    loadComponent: () => import('@features/autenticacion/login/login.component').then((m) => m.LoginComponent),
  },
  // Pantallas internas: exigen sesión vigente (sin ella, llevan a /login?volver=…).
  {
    path: '',
    component: LayoutComponent,
    canActivate: [sesionGuard],
    canActivateChild: [sesionGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        title: 'Inicio' + sufijo,
        loadChildren: () => import('@features/inicio/inicio.routes').then((m) => m.RUTAS_INICIO),
      },
      {
        path: 'contratos',
        title: 'Contratos' + sufijo,
        loadChildren: () => import('@features/contratos/contratos.routes').then((m) => m.RUTAS_CONTRATOS),
      },
      {
        path: 'pagos',
        title: 'Pagos' + sufijo,
        // El ADMIN registra; el abogado consulta los de sus contratos.
        canActivate: [rolGuard('ADMIN', 'ABOGADO')],
        loadChildren: () => import('@features/pagos/pagos.routes').then((m) => m.RUTAS_PAGOS),
      },
      {
        path: 'terceros',
        title: 'Terceros' + sufijo,
        loadChildren: () => import('@features/terceros/terceros.routes').then((m) => m.RUTAS_TERCEROS),
      },
      {
        path: 'proyectos',
        title: 'Proyectos' + sufijo,
        loadChildren: () => import('@features/proyectos/proyectos.routes').then((m) => m.RUTAS_PROYECTOS),
      },
      {
        path: 'abogados',
        title: 'Abogados' + sufijo,
        canActivate: [rolGuard('ADMIN', 'VICERRECTOR')],
        loadChildren: () => import('@features/abogados/abogados.routes').then((m) => m.RUTAS_ABOGADOS),
      },
      {
        path: 'catalogos',
        canActivate: [rolGuard('ADMIN')],
        loadChildren: () => import('@features/maestros/maestros.routes').then((m) => m.RUTAS_MAESTROS),
      },
      {
        path: 'estadisticas',
        title: 'Estadísticas' + sufijo,
        loadChildren: () => import('@features/estadisticas/estadisticas.routes').then((m) => m.RUTAS_ESTADISTICAS),
      },
      {
        path: 'reportes',
        title: 'Reportes' + sufijo,
        canActivate: [rolGuard('ADMIN', 'VICERRECTOR')],
        loadChildren: () => import('@features/reportes/reportes.routes').then((m) => m.RUTAS_REPORTES),
      },
      {
        path: 'usuarios',
        title: 'Usuarios' + sufijo,
        canActivate: [rolGuard('ADMIN')],
        loadChildren: () => import('@features/usuarios/usuarios.routes').then((m) => m.RUTAS_USUARIOS),
      },
      {
        path: 'mis-datos',
        title: 'Mis datos' + sufijo,
        canActivate: [rolGuard('ABOGADO')],
        loadComponent: () =>
          import('@features/abogados/paginas/mis-datos/mis-datos.component').then((m) => m.MisDatosComponent),
      },
      {
        path: 'configuracion',
        title: 'Configuración' + sufijo,
        loadChildren: () =>
          import('@features/configuracion/configuracion.routes').then((m) => m.RUTAS_CONFIGURACION),
      },
      { path: '**', redirectTo: 'inicio' },
    ],
  },
];
