/**
 * Roles del sistema, iguales al enum `Rol` del backend (campo `usuario.rol`):
 * ADMIN (administrador financiero: usuarios, maestros, catálogos y todos los contratos, pagos y cierre
 * incluidos), ABOGADO (solo sus contratos) y VICERRECTOR (por ahora solo lectura).
 */
export type Rol = 'ADMIN' | 'ABOGADO' | 'VICERRECTOR';

/** Texto que se muestra al usuario para cada rol. */
export const ETIQUETAS_ROL: Readonly<Record<Rol, string>> = {
  ADMIN: 'Administrador',
  ABOGADO: 'Abogado',
  VICERRECTOR: 'Vicerrector',
};
