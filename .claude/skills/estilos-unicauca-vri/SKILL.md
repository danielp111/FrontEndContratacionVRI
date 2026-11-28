---
name: estilos-unicauca-vri
description: Usar al crear o modificar cualquier pantalla, componente o estilo del frontend Angular del sistema de contratación VRI de la Universidad del Cauca.
---

# Estilos Unicauca para el frontend VRI

**Antes de escribir HTML o SCSS, lea `docs/DISENO.md` completo.** Es la guía obligatoria y manda sobre este resumen. La librería vive en `src/styles/unicauca/` y se carga una sola vez desde `src/styles.scss`. El documento fuente de la División TIC es confidencial: nunca lo copie, cite ni agregue al repositorio.

## Reglas de oro

1. No escriba colores hexadecimales fuera de `src/styles/unicauca/_tokens.scss`. En SCSS global use variables (`$color-primario`); en el `.scss` de un componente use `var(--vri-…)`.
2. Los errores van en **naranja** (`danger`, clases `--error`), nunca en rojo: el rojo es color de marca.
3. La marca es azul `primary` (#000066): header, sidebar, títulos, etiquetas y botón primario.
4. Títulos en Titillium Web, el resto en Open Sans (cuerpo 14 px). Ningún texto por debajo de 12 px; otros tamaños, de 2 en 2 px.
5. Contraste WCAG 2.1 AA (4.5:1) y al menos 5 tonos de separación en la paleta tonal.
6. Redacte de usted, claro y sin tecnicismos.
7. Use primero Bootstrap y las clases `vri-*`. No cree estilos ad hoc que repitan algo existente.

## Tokens

- Colores: `primario` #000066 (`-light` #5056AC hover/activo, `-dark` #07184A), `secundario` #9D0311 (asterisco de obligatorio), `secundario-light` #DB141C (solo franja del título y separador de la miga), `terciario` #1D72D3 (subtítulos), `error` #FF6D0A, `accesibilidad` #249300, `miga-de-pan` #A7A6B0.
- Tonos 10 a 98: `map-get($tonos-primario, 90)` o `var(--vri-primario-90)`.
- `$complementario-*`: solo ilustraciones, insignias, calendarios y franja del login.
- Bootstrap: `primary` azul, `secondary` **rojo**, `danger` naranja oscuro. **`.btn-secondary` es rojo: el botón secundario es `.btn-secundario`.**
- Radios: 0 menús y sidebar; 4 px campos y alertas; 8 px tooltips; 12 px tarjetas; 16 px cajones; 28 px modales; píldora en botones e insignias. Bootstrap ya los aplica.
- Para cambiar un valor, edite `_tokens.scss`; se propaga a Bootstrap y a `--vri-*`.

## Componentes

- **Botones**: `btn btn-primary` (uno por grupo de acciones), `btn btn-secundario` (contorno), `btn btn-terciario` (texto). Cancelar o volver nunca es primario. El texto dice la acción concreta ("Registrar pago"), no "Aceptar".
- **Pantalla interna**: `.vri-app` > `nav.vri-sidebar` + `.vri-principal` (`header.vri-header`, `main.vri-contenido`, `footer.vri-footer`). Ítem activo con `routerLinkActive="activo"`. Menú filtrado por rol; sidebar en `offcanvas` por debajo de `lg`. Incluya el menú "Configuración" con las políticas.
- **Título**: un único `<h1 class="vri-titulo-pagina"><span>Primera</span> palabra…</h1>` por pantalla.
- **Miga de pan**: solo con más de tres niveles, marcado `nav[aria-label="Miga de pan"] > ol.breadcrumb`.
- **Notificaciones**: solo por `NotificacionService` (`exito`, `info`, `error`, `seguridad`, `advertencia`): arriba a la derecha, 5 s, con X, una a la vez. `seguridad` lleva el ícono `lock`. `role="status"` para éxito e info, `role="alert"` para error y seguridad. Avisos fijos: `.vri-alerta.vri-alerta--<variante>`. Modales solo para acciones irreversibles.
- **Formularios**: `.form-label`, `.form-control`, `.form-select`, `.is-invalid`, `.invalid-feedback`. Obligatorio con `<span class="obligatorio">*</span>`. Campos calculados (valores, saldo, avances, DV, edad) de solo lectura con `.vri-campo-calculado`. Enlace a la Política de Protección de Datos junto a datos personales.
- **Tablas**: `table vri-tabla table-hover` dentro de `.table-responsive`; `.numero-contrato` y `.valor-moneda`.
- **Estados**: `vri-estado vri-estado--en-tramite|suscrito|en-ejecucion|terminado|liquidado|anulado`, con texto legible ("En ejecución"), nunca el enumerado.
- **Tarjetas y modales**: `.card`, `.vri-tarjeta-enlace` si es enlace, `.modal-title`.
- **Login**: `.vri-login` con `.vri-login__panel` (botón "Iniciar sesión con Google" y aviso del dominio @unicauca.edu.co), `.vri-login__imagen` y `.vri-footer-login`. Acceso rechazado: notificación `seguridad` que diga qué hacer.
- **Íconos**: Material Symbols Outlined con `aria-hidden="true"`; `lock` solo para seguridad; botón de solo ícono con `aria-label`.
- **Logos**: archivos oficiales en `src/assets/marca/`. Nunca los recorte del PDF ni los redibuje; si faltan, use marcador con `alt="Universidad del Cauca"`.

## Redacción

- Trate al usuario de usted: "Guarde los cambios antes de salir".
- Frases cortas y vocabulario del negocio ("número de contrato", no "consecutivo TRD").
- Cada error propone una solución: "No se pudo guardar el contrato. Revise los campos marcados en naranja".
- Las confirmaciones dicen qué pasó: "Se asignó el número 6.1-17.13/024".
- Muestre `ErrorRespuesta.mensaje` del backend tal cual.

## Accesibilidad (WCAG 2.1 AA, Resolución 1519 de 2020)

- Contraste de 4.5:1; verifique todo par de colores nuevo.
- No quite el `outline`; el foco siempre visible.
- `alt` en imágenes, `aria-hidden` en íconos decorativos.
- `<label for>` en cada campo y errores enlazados con `aria-describedby`.
- No comunique nada solo con color.
- Toda la pantalla debe usarse con teclado.

## Lista de verificación antes de entregar

- [ ] Sin hexadecimales nuevos fuera de `_tokens.scss`.
- [ ] Un H1 `.vri-titulo-pagina`; miga de pan si hay más de tres niveles.
- [ ] Un solo `btn-primary` por grupo; botones con acción concreta.
- [ ] Errores en naranja, de usted y con solución.
- [ ] Campos calculados de solo lectura con `.vri-campo-calculado`.
- [ ] Notificaciones por `NotificacionService`.
- [ ] Nada por debajo de 12 px y contraste ≥ 4.5:1.
- [ ] Navegable con teclado, `alt` en imágenes, `aria-label` en botones de ícono.
