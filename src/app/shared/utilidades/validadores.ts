import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Valida el texto ya recortado, como lo hace el backend (Jackson recorta antes de `@Valid`): los
 * espacios de los extremos no son un error. Devuelve `required`, `maxlength` o `pattern`.
 */
export function textoRecortado(opciones: { obligatorio: boolean; max: number; patron?: RegExp }): ValidatorFn {
  return (control: AbstractControl<string | null>): ValidationErrors | null => {
    const texto = (control.value ?? '').trim();
    if (texto === '') {
      return opciones.obligatorio ? { required: true } : null;
    }
    if (texto.length > opciones.max) {
      return { maxlength: { requiredLength: opciones.max, actualLength: texto.length } };
    }
    return opciones.patron && !opciones.patron.test(texto) ? { pattern: true } : null;
  };
}

/** Texto recortado, o null si quedó vacío (el backend también convierte "" en null). */
export function textoONulo(valor: string | null | undefined): string | null {
  const texto = (valor ?? '').trim();
  return texto === '' ? null : texto;
}

/**
 * Valores en pesos enteros, sin centavos, como `@Digits(fraction = 0)` del backend (valor sin IVA, IVA,
 * anticipo, CDP, RP, adición y pago). Devuelve `centavos`.
 */
export function pesosEnteros(control: AbstractControl<number | null>): ValidationErrors | null {
  const v = control.value;
  return v === null || Number.isInteger(v) ? null : { centavos: true };
}

/** Números enteros (días, cantidades). Devuelve `entero`. */
export function entero(control: AbstractControl<number | null>): ValidationErrors | null {
  const v = control.value;
  return v === null || Number.isInteger(v) ? null : { entero: true };
}
