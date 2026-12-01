import { Routes } from '@angular/router';

/**
 * Ruta /catalogos: los maestros y catálogos que administra el ADMIN. Cada uno es una ruta hija
 * y una opción del submenú "Catálogos" (core/layout/menu.ts).
 */
export const RUTAS_MAESTROS: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dependencias' },
  {
    path: 'dependencias',
    loadChildren: () => import('./dependencias/dependencias.routes').then((m) => m.RUTAS_DEPENDENCIAS),
  },
  {
    path: 'rubros',
    loadChildren: () => import('./rubros/rubros.routes').then((m) => m.RUTAS_RUBROS),
  },
  {
    path: 'ordenadores-gasto',
    loadChildren: () =>
      import('./ordenadores-gasto/ordenadores-gasto.routes').then((m) => m.RUTAS_ORDENADORES_GASTO),
  },
  {
    path: 'tipos-contrato',
    loadChildren: () => import('./tipos-contrato/tipos-contrato.routes').then((m) => m.RUTAS_TIPOS_CONTRATO),
  },
  {
    path: 'series-documentales',
    loadChildren: () =>
      import('./tipos-contrato/tipos-contrato.routes').then((m) => m.RUTAS_SERIES_DOCUMENTALES),
  },
  {
    path: 'clases-contrato',
    loadChildren: () =>
      import('./clases-contrato/clases-contrato.routes').then((m) => m.RUTAS_CLASES_CONTRATO),
  },
  {
    path: 'listas',
    loadChildren: () => import('./catalogos/catalogos.routes').then((m) => m.RUTAS_CATALOGOS),
  },
];
