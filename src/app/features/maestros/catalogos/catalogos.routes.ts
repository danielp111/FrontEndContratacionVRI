import { Routes } from '@angular/router';

const sufijo = ' · Contratación VRI';

/** Ruta /catalogos/listas: catálogos de listas cortas y sus ítems. */
export const RUTAS_CATALOGOS: Routes = [
  {
    path: '',
    title: 'Listas' + sufijo,
    loadComponent: () =>
      import('./paginas/catalogos-listado/catalogos-listado.component').then((m) => m.CatalogosListadoComponent),
  },
  {
    path: 'nuevo',
    title: 'Nueva lista' + sufijo,
    loadComponent: () =>
      import('./paginas/catalogo-formulario/catalogo-formulario.component').then(
        (m) => m.CatalogoFormularioComponent,
      ),
  },
  {
    path: ':codigo/editar',
    title: 'Editar lista' + sufijo,
    loadComponent: () =>
      import('./paginas/catalogo-formulario/catalogo-formulario.component').then(
        (m) => m.CatalogoFormularioComponent,
      ),
  },
  {
    path: ':codigo',
    title: 'Ítems de la lista' + sufijo,
    loadComponent: () =>
      import('./paginas/catalogo-items/catalogo-items.component').then((m) => m.CatalogoItemsComponent),
  },
  {
    path: ':codigo/items/nuevo',
    title: 'Nuevo ítem' + sufijo,
    loadComponent: () =>
      import('./paginas/item-formulario/item-formulario.component').then((m) => m.ItemFormularioComponent),
  },
  {
    path: ':codigo/items/:id/editar',
    title: 'Editar ítem' + sufijo,
    loadComponent: () =>
      import('./paginas/item-formulario/item-formulario.component').then((m) => m.ItemFormularioComponent),
  },
];
