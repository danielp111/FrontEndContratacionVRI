# shared

Piezas reutilizables y sin estado que importan las pantallas de `features/`. No llaman a la API ni importan nada de `features/`.

| Carpeta | Contenido |
|---|---|
| `componentes/` | Componentes de presentación: insignia de estado, selector de catálogo, campo calculado, paginador |
| `pipes/` | Formato de pesos colombianos (`$3.664.671.516`), fechas `dd/mm/aaaa`, etiquetas de estado |
| `directivas/` | Directivas de formulario y accesibilidad |
| `validadores/` | Validadores que repiten reglas del backend para la experiencia de usuario (DV del NIT, 390 caracteres, fechas en orden) |
| `utilidades/` | Funciones puras sin dependencias de Angular |
