/** Producción: el frontend y la API se publican en el mismo dominio. */
export const environment = {
  apiUrl: '/api',
  google: {
    /**
     * Client ID de OAuth de Google Cloud (tipo "Aplicación web"). Debe tener registrada como URI de
     * redirección autorizada la dirección `<origen>/login` del sistema publicado.
     */
    clientId: '25214454046-i2uktrrb8nuo3dqnufnssb3qrfd3769u.apps.googleusercontent.com',
    /** Solo se aceptan cuentas de este dominio (Google Workspace de la universidad). */
    dominio: 'unicauca.edu.co',
  },
};
