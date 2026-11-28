# core

Piezas únicas de la aplicación, que se cargan una sola vez y que usan todas las pantallas. No importa nada de `features/`.

| Carpeta | Contenido |
|---|---|
| `autenticacion/` | Sesión con Google, token y usuario actual con su rol |
| `interceptores/` | Interceptores HTTP: agregar `Authorization: Bearer …` y convertir los errores en `ErrorRespuesta` |
| `guardias/` | Guardias de ruta: sesión iniciada y rol (ABOGADO, FINANCIERO, ADMIN, CONSULTA) |
| `notificaciones/` | `NotificacionService` y el componente que pinta las notificaciones (ver `docs/DISENO.md`) |
| `configuracion/` | Constantes de la aplicación: nombre del sistema, versión y enlaces institucionales |
| `modelos/` | Tipos comunes del backend: `ErrorRespuesta` (con `aErrorRespuesta()` para convertir errores HTTP), `PaginaRespuesta`, roles, estados del contrato |
| `layout/` | Estructura de la pantalla interna: `.vri-app`, sidebar, header y footer. El menú se define en `layout/menu.ts` |
