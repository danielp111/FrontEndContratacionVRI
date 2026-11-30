# core

Piezas únicas de la aplicación, que se cargan una sola vez y que usan todas las pantallas. No importa nada de `features/`.

| Carpeta | Contenido |
|---|---|
| `autenticacion/` | Inicio de sesión con Google (OpenID Connect, `GoogleOidcService`), sesión y token (`AuthService`) y usuario actual con su rol |
| `interceptores/` | `autenticacionInterceptor`: agrega `Authorization: Bearer …` a las llamadas a la API y cierra la sesión si responde 401 |
| `guardias/` | `sesionGuard` (pantallas internas → /login?volver=…) y `sinSesionGuard` (/login con sesión → /inicio). Falta el de rol |
| `notificaciones/` | `NotificacionService` y el componente que pinta las notificaciones (ver `docs/DISENO.md`) |
| `configuracion/` | Constantes de la aplicación: nombre del sistema, versión y enlaces institucionales |
| `modelos/` | Tipos comunes del backend: `ErrorRespuesta` (con `aErrorRespuesta()` para convertir errores HTTP), `PaginaRespuesta`, roles, estados del contrato |
| `layout/` | Estructura de la pantalla interna: `.vri-app`, sidebar, header y footer. El menú se define en `layout/menu.ts` |
