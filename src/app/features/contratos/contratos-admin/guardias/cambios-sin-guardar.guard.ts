import { CanDeactivateFn } from '@angular/router';

/** Pantalla con un formulario que puede tener cambios sin guardar. */
export interface ConCambiosSinGuardar {
  tieneCambiosSinGuardar(): boolean;
}

export const MENSAJE_CAMBIOS_SIN_GUARDAR =
  'El contrato tiene cambios sin guardar. Si sale ahora, se perderán. ¿Desea salir sin guardar?';

/** Antes de salir de la pantalla, pide confirmación si hay cambios sin guardar. */
export const cambiosSinGuardarGuard: CanDeactivateFn<ConCambiosSinGuardar> = (pantalla) =>
  !pantalla.tieneCambiosSinGuardar() || window.confirm(MENSAJE_CAMBIOS_SIN_GUARDAR);
