import { MENU_PRINCIPAL, menuParaRol } from './menu';

describe('menú por rol', () => {
  const etiquetas = (rol: Parameters<typeof menuParaRol>[1]) => menuParaRol(MENU_PRINCIPAL, rol).map((o) => o.etiqueta);

  it('el administrador ve todo', () => {
    expect(etiquetas('ADMIN')).toEqual(MENU_PRINCIPAL.map((o) => o.etiqueta));
  });

  it('el abogado no ve abogados, usuarios, catálogos ni reportes; sí las estadísticas', () => {
    // Pagos lo ve en solo lectura (los de sus contratos); registrarlos es del administrador financiero.
    expect(etiquetas('ABOGADO')).toEqual([
      'Inicio',
      'Contratos',
      'Pagos',
      'Terceros',
      'Proyectos',
      'Estadísticas',
      'Configuración',
    ]);
  });

  it('el vicerrector ve además abogados, estadísticas y reportes', () => {
    expect(etiquetas('VICERRECTOR')).toEqual([
      'Inicio',
      'Contratos',
      'Terceros',
      'Proyectos',
      'Abogados',
      'Estadísticas',
      'Reportes',
      'Configuración',
    ]);
  });

  it('sin sesión solo quedan las opciones sin rol', () => {
    expect(etiquetas(null)).not.toContain('Catálogos');
  });
});
