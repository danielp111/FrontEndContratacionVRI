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
  /**
   * Roles que ven la opción. Sin roles, la ven todos. Es solo para no ofrecer lo que el rol no
   * puede usar: las rutas tienen además `rolGuard` y el backend valida cada petición.
   */
  roles?: readonly Rol[];
}

export const MENU_PRINCIPAL: readonly OpcionMenu[] = [
  { etiqueta: 'Inicio', icono: 'home', ruta: '/inicio' },
  { etiqueta: 'Contratos', icono: 'description', ruta: '/contratos' },
  { etiqueta: 'Pagos', icono: 'payments', ruta: '/pagos', roles: ['ADMIN', 'ABOGADO'] },
  { etiqueta: 'Terceros', icono: 'groups', ruta: '/terceros' },
  { etiqueta: 'Proyectos', icono: 'science', ruta: '/proyectos' },
  { etiqueta: 'Abogados', icono: 'gavel', ruta: '/abogados', roles: ['ADMIN', 'VICERRECTOR'] },
  { etiqueta: 'Usuarios', icono: 'manage_accounts', ruta: '/usuarios', roles: ['ADMIN'] },
  {
    etiqueta: 'Catálogos',
    icono: 'list_alt',
    ruta: '/catalogos',
    roles: ['ADMIN'],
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
  { etiqueta: 'Estadísticas', icono: 'monitoring', ruta: '/estadisticas' },
  { etiqueta: 'Reportes', icono: 'bar_chart', ruta: '/reportes', roles: ['ADMIN', 'VICERRECTOR'] },
  { etiqueta: 'Configuración', icono: 'settings', ruta: '/configuracion' },
];

/** Opciones (y subopciones) que ve un rol. Sin sesión, solo las que no piden rol. */
export function menuParaRol(menu: readonly OpcionMenu[], rol: Rol | null): OpcionMenu[] {
  const visible = (o: OpcionMenu) => !o.roles || (rol !== null && o.roles.includes(rol));
  return menu
    .filter(visible)
    .map((o) => (o.hijos ? { ...o, hijos: o.hijos.filter(visible) } : o))
    .filter((o) => !o.hijos || o.hijos.length > 0);
}
