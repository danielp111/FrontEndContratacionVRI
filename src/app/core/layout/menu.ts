import { Rol } from '@core/modelos/rol';

/** Opción del menú principal. */
export interface OpcionMenu {
  etiqueta: string;
  /** Nombre del ícono de Material Symbols Outlined. */
  icono: string;
  ruta: string;
  /** Roles que ven la opción. Sin roles, la ven todos. Aún no se filtra. */
  roles?: readonly Rol[];
}

export const MENU_PRINCIPAL: readonly OpcionMenu[] = [
  { etiqueta: 'Inicio', icono: 'home', ruta: '/inicio' },
  { etiqueta: 'Contratos', icono: 'description', ruta: '/contratos' },
  { etiqueta: 'Terceros', icono: 'groups', ruta: '/terceros' },
  { etiqueta: 'Abogados', icono: 'gavel', ruta: '/abogados' },
  { etiqueta: 'Catálogos', icono: 'list_alt', ruta: '/catalogos' },
  { etiqueta: 'Reportes', icono: 'bar_chart', ruta: '/reportes' },
  { etiqueta: 'Configuración', icono: 'settings', ruta: '/configuracion' },
];
