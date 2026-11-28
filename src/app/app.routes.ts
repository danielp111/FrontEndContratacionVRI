import { Routes } from '@angular/router';

import { LayoutComponent } from '@core/layout/layout.component';

const sufijo = ' · Contratación VRI';

export const routes: Routes = [
  // El login, cuando exista, va aquí: fuera del layout.
  {
    path: '',
    component: LayoutComponent,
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
        path: 'terceros',
        title: 'Terceros' + sufijo,
        loadChildren: () => import('@features/terceros/terceros.routes').then((m) => m.RUTAS_TERCEROS),
      },
      {
        path: 'abogados',
        title: 'Abogados' + sufijo,
        loadChildren: () => import('@features/abogados/abogados.routes').then((m) => m.RUTAS_ABOGADOS),
      },
      {
        path: 'catalogos',
        title: 'Catálogos' + sufijo,
        loadChildren: () =>
          import('@features/maestros/catalogos/catalogos.routes').then((m) => m.RUTAS_CATALOGOS),
      },
      {
        path: 'reportes',
        title: 'Reportes' + sufijo,
        loadChildren: () => import('@features/reportes/reportes.routes').then((m) => m.RUTAS_REPORTES),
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
