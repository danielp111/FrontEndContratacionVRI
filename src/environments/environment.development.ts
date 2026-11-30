/** Desarrollo (ng serve): la API corre aparte, en el backend de Spring Boot. */
export const environment = {
  apiUrl: 'http://localhost:8080/api',
  google: {
    /**
     * Client ID de OAuth de Google Cloud para desarrollo. En la consola de Google Cloud, el cliente
     * debe tener como URI de redirección autorizada `http://localhost:4200/login`.
     */
    clientId: '25214454046-i2uktrrb8nuo3dqnufnssb3qrfd3769u.apps.googleusercontent.com',
    dominio: 'unicauca.edu.co',
  },
};
