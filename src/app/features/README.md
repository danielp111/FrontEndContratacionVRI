# features

Una carpeta por área funcional, con los mismos nombres de dominio del backend (`BackEndContratacionVRI`). Cada una tiene sus rutas (`<area>.routes.ts`, cargadas con `loadChildren`), sus pantallas, su servicio HTTP y sus modelos. Un área puede usar `core/` y `shared/`, pero no importa otra área.

| Carpeta | API del backend |
|---|---|
| `autenticacion/` | Pantalla de inicio de sesión con Google |
| `inicio/` | Tablero inicial según el rol. ADMIN: propósito del sistema, los seis estados del contrato con su descripción y qué los hace avanzar (`DESCRIPCION_ESTADOS`), y una tarjeta por tipo de contrato con sus observaciones pendientes (`GET /api/contratos/observaciones-pendientes/por-tipo`). Los demás roles, pendiente |
| `configuracion/` | Políticas de Protección de Datos y de Seguridad de la Información (menú obligatorio) |
| `contratos/` | `/api/contratos`, códigos UNSPSC, CDP y RP, seguimientos, pólizas, adiciones (otrosíes), observaciones, cierre y anulación. Modelos, servicios, componentes (observaciones por campo, UNSPSC, CDP y RP, supervisión, pólizas, adiciones, resumen) y las páginas de listado y expediente (`paginas/`) son comunes y se ajustan al rol. Cada rol tiene sus rutas: `contratos-admin/` (todos los contratos; cierre, anulación y observaciones; no crea) y `contratos-abogado/` (sus contratos y «Nuevo contrato»; cierre, responsable y observaciones en solo lectura). Vicerrector, pendiente |
| `pagos/` | `/api/contratos/{id}/pagos`: contratos con fecha de inicio y resumen financiero. ADMIN registra un pago y corrige o borra el último; el abogado consulta los de sus contratos |
| `terceros/` | `/api/terceros` (personas naturales y jurídicas; ADMIN y ABOGADO crean; solo ADMIN edita y cambia el estado) |
| `proyectos/` | `/api/proyectos` (ADMIN y ABOGADO crean; solo ADMIN edita y cambia el estado) |
| `abogados/` | `/api/abogados` (ADMIN y VICERRECTOR; solo ADMIN guarda) y «Mis datos» (`/mis-datos`, el abogado edita su contacto con `PUT /api/abogados/yo`) |
| `reportes/` | ADMIN y VICERRECTOR. Reporte SIRECI por mes (`/api/reportes-sireci`) con sus dos formularios, F5.2 (contratos) y F5.4 (convenios y contratos interadministrativos): `sireci` lista los meses generados con contratos y convenios (ver y descargar el Excel de cada formulario) y, al ADMIN, le permite generar un mes nuevo o volver a generar el último (con confirmación); `sireci/:anio/:mes?formulario=F5_4` muestra, en una pestaña por formulario, las columnas principales de cada fila con búsqueda (en el F5.4: entidad, valor total y garantía). Un formulario sin filas en el mes se explica y su Excel sale con «2 NO». `sireci/ayuda` («¿Qué contratos entran?», enlazada desde las dos páginas) explica qué contratos entran, cuáles no y en qué formulario, y trae la vista previa de un mes (`GET …/{anio}/{mes}/vista-previa`, solo lee, con los datos de hoy): selector de mes (por defecto el último terminado), resumen y las tablas «Entran» y «No entran» con el motivo, búsqueda y paginación en el navegador (`app-paginador` con `PaginacionLocal`: 10, 20 o 50 filas). El Excel se descarga con `HttpClient` (lleva el token) y `shared/utilidades/archivos.ts`. Pendientes: consolidado anual y lista de chequeo SECOP |
| `maestros/` | Catálogos (ruta `/catalogos`): dependencias, rubros, listas del sistema (`/catalogos/listas`, catálogos y sus opciones), clases de contrato SIRECI (`/catalogos/clases-contrato`), tipos de contrato y series documentales (`/catalogos/tipos-contrato`, `/catalogos/series-documentales`) y ordenadores del gasto (`/catalogos/ordenadores-gasto`); solo ADMIN los modifica |
| `usuarios/` | `/api/usuarios`: cuentas del sistema y su rol (solo ADMIN) |

Estructura sugerida dentro de un área:

```
contratos/
  contratos.routes.ts
  paginas/        pantallas enrutables (listado, formulario, detalle)
  componentes/    piezas propias del área
  servicios/      contrato.service.ts (llamadas HTTP)
  modelos/        interfaces con los nombres de campos del backend
```
