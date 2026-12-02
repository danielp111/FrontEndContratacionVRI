/**
 * Pago de un contrato (`/api/contratos/{id}/pagos`). El número lo asigna el backend (1, 2, 3…) y
 * solo el último pago se corrige o se borra, para no romper la numeración.
 */
export interface Pago {
  id: number;
  numero: number;
  valor: number;
  /** AAAA-MM-DD. */
  fecha: string;
  registradoPorId: number | null;
  /** Saldo del contrato después del cambio; null en el listado. */
  saldo: number | null;
  /** Avisos que no impiden guardar ("pactó 6 pagos y este es el pago 7"). */
  advertencias: string[];
}

/** `PagoDTOPeticion`: el número no se envía. */
export interface PagoPeticion {
  valor: number;
  fecha: string;
}

/** Fila de la tabla: el pago con el acumulado y el saldo que dejó. */
export interface FilaPago extends Pago {
  acumulado: number;
  /** null si el contrato aún no tiene valor final. */
  saldoDespues: number | null;
}

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Acumulado y saldo después de cada pago: saldo = valor final − anticipo − pagos acumulados. */
export function filasConAcumulado(pagos: Pago[], valorFinal: number | null, anticipo: number | null): FilaPago[] {
  let acumulado = 0;
  return [...pagos]
    .sort((a, b) => a.numero - b.numero)
    .map((pago) => {
      acumulado = redondear(acumulado + pago.valor);
      const saldoDespues = valorFinal === null ? null : redondear(valorFinal - (anticipo ?? 0) - acumulado);
      return { ...pago, acumulado, saldoDespues };
    });
}

/** `@Digits(integer = 16, fraction = 2)`. */
export const VALOR_PAGO_MAXIMO = 9_999_999_999_999_999.99;
