/** Roles del sistema, iguales al campo `usuario.rol` del backend. */
export type Rol = 'ABOGADO' | 'FINANCIERO' | 'ADMIN' | 'CONSULTA';

/** Texto que se muestra al usuario para cada rol. */
export const ETIQUETAS_ROL: Readonly<Record<Rol, string>> = {
  ABOGADO: 'Abogado',
  FINANCIERO: 'Financiero',
  ADMIN: 'Administrador',
  CONSULTA: 'Consulta',
};
