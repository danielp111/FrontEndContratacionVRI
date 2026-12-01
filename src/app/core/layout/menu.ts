import { Rol } from '@core/modelos/rol';

/** Opción del menú principal. */
export interface OpcionMenu {
  etiqueta: string;
  /** Nombre del ícono de Material Symbols Outlined. Las opciones de un submenú van sin ícono. */
  icono?: string;
  /** Ruta de la opción. En un grupo con `hijos`, el prefijo común de sus rutas. */
  ruta: string;
  /** Si tiene hijos, la opción es un grupo que se despliega (submenú) y no navega. */
  hijos?: readonly OpcionMenu[];
  /** Roles que ven la opción. Sin roles, la ven todos. Aún no se filtra. */
  roles?: readonly Rol[];
}

export const MENU_PRINCIPAL: readonly OpcionMenu[] = [
  { etiqueta: 'Inicio', icono: 'home', ruta: '/inicio' },
  { etiqueta: 'Contratos', icono: 'description', ruta: '/contratos' },
  { etiqueta: 'Terceros', icono: 'groups', ruta: '/terceros' },
  { etiqueta: 'Proyectos', icono: 'science', ruta: '/proyectos' },
  { etiqueta: 'Abogados', icono: 'gavel', ruta: '/abogados' },
  {
    etiqueta: 'Catálogos',
    icono: 'list_alt',
    ruta: '/catalogos',
    hijos: [
      { etiqueta: 'Dependencias', ruta: '/catalogos/dependencias' },
      { etiqueta: 'Rubros presupuestales', ruta: '/catalogos/rubros' },
      { etiqueta: 'Ordenadores del gasto', ruta: '/catalogos/ordenadores-gasto' },
      { etiqueta: 'Tipos de contrato', ruta: '/catalogos/tipos-contrato' },
      { etiqueta: 'Series documentales', ruta: '/catalogos/series-documentales' },
      { etiqueta: 'Clases de contrato', ruta: '/catalogos/clases-contrato' },
      { etiqueta: 'Listas', ruta: '/catalogos/listas' },
    ],
  },
  { etiqueta: 'Reportes', icono: 'bar_chart', ruta: '/reportes' },
  { etiqueta: 'Configuración', icono: 'settings', ruta: '/configuracion' },
];
