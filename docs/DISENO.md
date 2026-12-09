# Guía de diseño Unicauca para el frontend VRI

Reglas obligatorias de interfaz para el sistema de contratación directa de la VRI. Salen del Sistema de Diseño UX-UI de la División TIC de la Universidad del Cauca (versión 2024). Ese documento es confidencial y **no se guarda en este repositorio**: aquí solo están las reglas y los valores que el código necesita.

La librería de estilos vive en `src/styles/unicauca/` y se carga una sola vez desde `src/styles.scss`. Toda pantalla nueva debe construirse con sus clases y tokens.

## Reglas de oro

1. **No escribir colores hexadecimales** fuera de `src/styles/unicauca/_tokens.scss`. En SCSS global usar las variables (`$color-primario`); en los estilos de un componente Angular usar las propiedades CSS (`var(--vri-primario)`).
2. **El error es naranja, nunca rojo.** El rojo (#9D0311 / #DB141C) es color de marca. Para errores y validaciones usar `danger` de Bootstrap (que aquí es naranja) o las clases `--error`.
3. **El color de marca es el azul #000066** (`primary`). Se usa en header, sidebar, títulos, etiquetas de formulario y botón primario.
4. **Títulos en Titillium Web, todo lo demás en Open Sans.** Ningún texto por debajo de 12 px.
5. **Contraste**: texto y fondo separados al menos 5 tonos en la paleta tonal (ej. texto tono 10 o 20 sobre fondo tono 90). Además debe cumplir WCAG 2.1 AA (4.5:1), como exige la Resolución 1519 de 2020 de MinTIC.
6. **Redacción de usted**, clara y sin tecnicismos (ver "Redacción").
7. **Usar Bootstrap primero** (grid, utilidades, `.form-*`, `.table`, `.modal`, `.breadcrumb`) y las clases `vri-*` de la librería. No crear estilos ad hoc que repitan algo que ya existe.

## Colores

| Token SCSS | Propiedad CSS | Hex | Uso |
| --- | --- | --- | --- |
| `$color-primario` | `--vri-primario` | #000066 | Marca: header, sidebar, títulos, botón primario, enlaces |
| `$color-primario-light` | `--vri-primario-light` | #5056AC | Hover de botones y tarjetas, ítem activo del sidebar |
| `$color-primario-dark` | `--vri-primario-dark` | #07184A | Fondos oscuros, submenú del sidebar |
| `$color-secundario` | `--vri-secundario` | #9D0311 | Rojo institucional: asterisco de obligatorio, énfasis puntual |
| `$color-secundario-light` | `--vri-secundario-light` | #DB141C | Franja del título de página y separador de la miga de pan. Nada más |
| `$color-terciario` | `--vri-terciario` | #1D72D3 | Subtítulos e ilustraciones |
| `$color-error` | `--vri-error` | #FF6D0A | Borde de campos inválidos, íconos de error |
| `$color-accesibilidad` | `--vri-accesibilidad` | #249300 | Botón de herramientas de accesibilidad |
| `$color-miga-de-pan` | `--vri-miga-de-pan` | #A7A6B0 | Texto de la miga de pan |

Paletas tonales completas (`$tonos-primario`, `$tonos-secundario`, `$tonos-terciario`, `$tonos-neutro`, `$tonos-error`) con tonos 10 a 98: en SCSS `map-get($tonos-primario, 90)`, en CSS `var(--vri-primario-90)`.

**Colores complementarios** (`$complementario-*`): solo para ilustraciones, insignias, calendarios y la franja del footer de login. Nunca para botones, texto de cuerpo ni fondos de página.

Equivalencias en Bootstrap: `primary` = #000066, `secondary` = rojo #9D0311, `danger` = naranja oscuro #8D3800, `success` = #249337, `info` = #0053A0, `warning` = #F8AE15, `seguridad` = #373D92.

> **Cuidado:** `.btn-secondary` de Bootstrap es **rojo**. El "botón secundario" del sistema de diseño es `.btn-secundario`.

## Tipografía

| Rol | Elemento / clase | Fuente | Peso | Tamaño / interlínea | Uso |
| --- | --- | --- | --- | --- | --- |
| H1 | `h1`, `.vri-titulo-pagina` | Titillium Web | 700 | 32 / 41 px | Título principal de la página (uno por pantalla) |
| H2 | `h2` | Titillium Web | 700 | 22 / 30 px | Nombre del sistema en el header |
| H3 | `h3` | Titillium Web | 600 | 18 / 22.5 px | Secciones, títulos de tarjeta y de modal |
| H4 | `h4` | Titillium Web | 700 | 16 / 30 px | Tarjetas con ícono |
| H5 | `h5` | Titillium Web | 600 | 16 / 30 px | Menú secundario, título de tablas |
| H6 | `h6` | Titillium Web | 400 | 14 / 23 px | Títulos de filtro, buscador |
| Cuerpo | `body` | Open Sans | 400 | 14 / 26 px | Texto general, tablas, formularios |
| Body 1 | `.texto-body-1` | Open Sans | 700 | 14 / 26 px | Títulos de menú desplegable |
| Body 2 | `.texto-body-2` | Open Sans | 600 | 14 / 26 px | Texto destacado, descriptores |
| Body 3 | `.texto-body-3` | Open Sans | 400 | 12 / 21 px | Notas, filtros, enlaces del footer |
| Botón | `.btn` | Open Sans | 600 | 12 / 19 px | Todos los botones |

Si se necesita un tamaño que no está en la tabla, subir o bajar de 2 en 2 px.

## Forma (radios)

| Token | Valor | Dónde |
| --- | --- | --- |
| `$radio-ninguno` | 0 | Sidebar, barras de navegación, pestañas, listas, menús |
| `$radio-xs` | 4 px | Campos de texto, selects, notificaciones, alertas, dropdowns |
| `$radio-sm` | 8 px | Tooltips |
| `$radio-md` | 12 px | Tarjetas, barra de búsqueda |
| `$radio-lg` | 16 px | Cajones de navegación, botón flotante |
| `$radio-xl` | 28 px | Modales y diálogos, selector de fecha |
| `$radio-lleno` | 50rem | Botones, insignias, interruptores |

Bootstrap ya está configurado con estos valores: `.card`, `.modal`, `.form-control` y `.btn` salen con el radio correcto sin clases extra.

## Componentes

### Botones

```html
<button class="btn btn-primary">Asignar número</button>      <!-- acción principal, una por vista -->
<button class="btn btn-secundario">Exportar</button>         <!-- contorno azul -->
<button class="btn btn-terciario">Limpiar filtros</button>   <!-- solo texto -->
<button class="btn btn-primary"><span class="material-symbols-outlined">add</span>Nuevo contrato</button>
```

- Píldora, padding 11 × 20 px, Open Sans 600 de 12 px. Los estados hover, presionado y deshabilitado ya están definidos.
- Máximo un `btn-primary` por grupo de acciones. Cancelar o volver es `btn-terciario` o `btn-secundario`.
- El texto dice la acción concreta: "Guardar contrato", "Registrar pago", "Anular número". Evitar "Aceptar" u "OK".

### Estructura de pantalla interna

```html
<div class="vri-app">
  <nav class="vri-sidebar" aria-label="Menú principal">
    <div class="vri-sidebar__logo"><img src="assets/marca/unicauca-horizontal-blanco.png" alt="Universidad del Cauca"></div>
    <ul class="vri-sidebar__menu">
      <li><a class="vri-sidebar__item" routerLink="/contratos" routerLinkActive="activo" ariaCurrentWhenActive="page">
        <span class="material-symbols-outlined" aria-hidden="true">description</span>Contratos</a></li>
    </ul>
  </nav>
  <div class="vri-principal">
    <header class="vri-header">
      <p class="vri-header__sistema">Sistema de Contratación Directa VRI</p>
      <button class="vri-header__usuario"> <img [src]="foto" alt=""> <span>
        <span class="vri-header__nombre">{{ nombre }}</span><span class="vri-header__rol">{{ rol }}</span></span>
      </button>
    </header>
    <main class="vri-contenido"><router-outlet /></main>
    <footer class="vri-footer">…</footer>
  </div>
</div>
```

- **Sidebar**: fondo #000066, logo vertical blanco arriba, ítems con ícono a la izquierda. Ítem activo `.activo` (#5056AC), hover #828AE3. Los submenús van en `ul.vri-sidebar__submenu`. El menú se filtra por rol (ABOGADO, FINANCIERO, ADMIN, CONSULTA).
- **Header**: blanco con línea inferior; nombre completo del sistema a la izquierda; foto de Google, nombre y rol del usuario a la derecha, con menú desplegable (cerrar sesión).
- **Footer interno** (`.vri-footer`): centrado, dos renglones. Primero el año, el nombre del sistema y "Vicerrectoría de Investigaciones". Después "División de Tecnologías de la Información y las Comunicaciones", la versión y el enlace a Soporte técnico.
- **Menú obligatorio "Configuración"**: lleva a una pantalla con la Política de Protección de Datos Personales y la Política de Seguridad de la Información.
- En pantallas menores a `lg` el sidebar se oculta; mostrarlo con un `offcanvas` de Bootstrap desde un botón en el header.

### Título de página

```html
<h1 class="vri-titulo-pagina"><span>Contratos</span> en trámite</h1>
```

Toda pantalla tiene un único H1. La primera palabra va en un `<span>`, que dibuja la franja roja de 4 px.

### Miga de pan

Solo cuando la ruta tiene más de tres niveles, por ejemplo Contratos > 6.1-17.13/023 > Pagos. Se usa el marcado de Bootstrap: `nav[aria-label="Miga de pan"] > ol.breadcrumb > li.breadcrumb-item`. El estilo (Open Sans Light de 14 px, #A7A6B0 y separador ">" rojo) ya está aplicado.

### Notificaciones (toasts)

- Siempre **arriba a la derecha**, se cierran solas a los **5 segundos**, tienen **X** para cerrar y **solo se muestra una a la vez** (una nueva reemplaza a la anterior).
- Hay un solo `NotificacionService` en la aplicación, con los métodos `exito()`, `info()`, `error()`, `seguridad()` y `advertencia()`. Lo pinta un componente con el marcado de `componentes/_notificaciones.scss`.
- Variantes: `--exito` (verde, ícono `check_circle`), `--info` (azul, `info`), `--error` (naranja, `error`), `--seguridad` (lila, ícono **`lock`** obligatorio) y `--advertencia` (amarillo, `warning`).
- Accesibilidad: `role="status"` para éxito e info; `role="alert"` para error y seguridad.
- Para mensajes fijos dentro de la página, como el aviso de posible fraccionamiento, usar `.vri-alerta.vri-alerta--<variante>` con la misma estructura.
- Los modales se reservan para confirmar acciones irreversibles (anular un número, enviar un reporte SIRECI) o alertas de seguridad críticas.

### Formularios

- Marcado de Bootstrap: `.form-label`, `.form-control`, `.form-select`, `.is-invalid` e `.invalid-feedback`. Las etiquetas salen en azul y en peso 600.
- Campo obligatorio: `<label class="form-label">Objeto<span class="obligatorio">*</span></label>`.
- Error: `.is-invalid` pone el borde naranja, y `.invalid-feedback` muestra el mensaje con ícono. El mensaje dice qué falta y cómo corregirlo, por ejemplo "Escriba el número de cédula del supervisor".
- Los campos calculados (valor inicial, valor final, saldo, avances, DV, edad) son de solo lectura y llevan `.vri-campo-calculado`. Nunca se editan.
- Pedir solo los datos estrictamente necesarios. Junto a los formularios de datos personales (terceros) va un enlace a la Política de Protección de Datos.

### Tablas

`<table class="table vri-tabla table-hover">`. El encabezado va en Titillium con fondo lila claro. El número de contrato usa `.numero-contrato` y los valores en pesos `.valor-moneda` (alineados a la derecha, con cifras tabulares). Para listas largas, envolver la tabla en `.table-responsive`.

### Estados del contrato

```html
<span class="vri-estado vri-estado--en-ejecucion">En ejecución</span>
```

Modificadores: `--en-tramite`, `--suscrito`, `--en-ejecucion`, `--suspendido` (violeta), `--terminado`, `--liquidado`, `--anulado` (este último sale tachado). Corresponden a los estados `EN_TRAMITE`, `SUSCRITO`, `EN_EJECUCION`, `SUSPENDIDO`, `TERMINADO`, `LIQUIDADO` y `ANULADO` del backend. El texto visible va en minúsculas con tilde, nunca el valor del enumerado.

### Tarjetas y modales

`.card` (radio de 12 px). Para tarjetas que son enlaces se agrega `.vri-tarjeta-enlace`. Los títulos de modal van con `.modal-title` (H3 azul). Los modales tienen radio de 28 px.

### Login

- Estructura `.vri-login`: a la izquierda `.vri-login__panel` con el logo, el título, el botón **"Iniciar sesión con Google"** (`btn btn-primary`) y el aviso "Use su cuenta institucional @unicauca.edu.co". A la derecha `.vri-login__imagen`, con una fotografía institucional.
- Abajo va `.vri-footer-login`, con la franja de cinco colores. A la izquierda "Universidad del Cauca" y su NIT; en el centro el nombre del sistema, la vicerrectoría y el correo de contacto; a la derecha la División TIC, la versión y el año. En la última línea van la nota de acreditación y los enlaces a las políticas y a soporte.
- Si el acceso es rechazado (dominio distinto o usuario inactivo), mostrar una notificación `--seguridad` con el candado y un mensaje que diga qué hacer, por ejemplo: "Su cuenta no está habilitada en el sistema. Comuníquese con el administrador de la VRI."

## Íconos

Se usa Material Symbols Outlined (`<span class="material-symbols-outlined" aria-hidden="true">nombre</span>`), con trazo simple. El ícono `lock` se reserva para todo lo relacionado con seguridad. Un ícono que funciona como botón sin texto lleva `aria-label`.

## Logos

Los archivos oficiales van en `src/assets/marca/`: `unicauca-horizontal-blanco.png` para el sidebar (logo horizontal blanco sobre su fondo #000066, igual al del sidebar; se le quitó solo el margen y la sombra de presentación, sin tocar el logo) y `unicauca-azul.png` para el login (logo vertical azul con escudo, fondo transparente; en pantalla mide 96 px de alto para que el escudo se distinga). No se recortan del PDF ni se redibujan. Si todavía no existen, se deja el `alt="Universidad del Cauca"` y un marcador de posición.

## Redacción

- Tratar al usuario de **usted**: "Guarde los cambios antes de salir", "El pago se registró exitosamente".
- Tono institucional, cercano y honesto. Frases cortas y sin tecnicismos: decir "número de contrato", no "consecutivo TRD".
- Cada error propone una solución: "No se pudo guardar el contrato. Revise los campos marcados en naranja".
- Las confirmaciones dicen qué pasó y con qué: "Se asignó el número 6.1-17.13/024".
- Los mensajes de error que llegan del backend (`ErrorRespuesta.mensaje`) se muestran tal cual, así que el backend debe redactarlos con estas mismas reglas.

## Accesibilidad (Resolución 1519 de 2020 de MinTIC, WCAG 2.1 AA)

- Contraste mínimo de 4.5:1 en el texto. Todos los pares de la librería lo cumplen; si se crea uno nuevo, hay que verificarlo.
- El foco debe verse siempre (`:focus-visible` ya está estilizado). No quitar el `outline`.
- Toda imagen lleva `alt`; los íconos decorativos llevan `aria-hidden="true"`.
- Los formularios usan `<label for>` asociado y los errores van enlazados con `aria-describedby`.
- No transmitir información solo con el color: los estados del contrato llevan texto, y los errores llevan ícono y mensaje.
- La pantalla se debe poder usar completa con el teclado.

## Lista de verificación antes de entregar una pantalla

- [ ] No hay colores hexadecimales nuevos fuera de `_tokens.scss`.
- [ ] Tiene un H1 `.vri-titulo-pagina` y, si hay más de tres niveles, una miga de pan.
- [ ] Hay un solo `btn-primary` por grupo de acciones, y los botones dicen la acción concreta.
- [ ] Los errores se ven en naranja, con mensaje en tono de usted que propone una solución.
- [ ] Los campos calculados son de solo lectura y llevan `.vri-campo-calculado`.
- [ ] Las notificaciones salen por `NotificacionService`: arriba a la derecha, 5 s, una a la vez.
- [ ] Ningún texto mide menos de 12 px y el contraste es de al menos 4.5:1.
- [ ] Se puede navegar con el teclado, las imágenes tienen `alt` y los íconos de solo botón tienen `aria-label`.

## Pendientes con la División TIC

- Archivos oficiales del logo (SVG) y acceso al Figma de componentes generales.
- Confirmar el color de advertencia (#F8AE15, que no está en el sistema de diseño) y los colores de las insignias de estado.
- Qué herramientas debe incluir el botón de accesibilidad.
