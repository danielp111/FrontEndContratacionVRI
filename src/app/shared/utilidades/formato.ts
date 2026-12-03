/** Formatos de la interfaz (docs/DISENO.md): pesos con separador de miles y fechas dd/mm/aaaa. */

const NUMERO_CO = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 });

/** "2026-01-31" → "31/01/2026" (sin pasar por Date, para no correr el día por la zona horaria). */
export function formatearFecha(iso: string | null | undefined): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? '');
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : '';
}

/** "2026-01-31T14:05:00" → "31/01/2026 14:05". */
export function formatearFechaHora(iso: string | null | undefined): string {
  const hora = /T(\d{2}:\d{2})/.exec(iso ?? '');
  const fecha = formatearFecha(iso);
  return hora && fecha ? `${fecha} ${hora[1]}` : fecha;
}

/** 3664671516 → "$3.664.671.516"; null → "". */
export function formatearPesos(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || Number.isNaN(valor)) {
    return '';
  }
  return `${valor < 0 ? '−' : ''}$${NUMERO_CO.format(Math.abs(valor))}`;
}

/** 45.5 → "45,5 %"; null → "". */
export function formatearPorcentaje(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? '' : `${NUMERO_CO.format(valor)} %`;
}

/** 1234.5 → "1.234,5". */
export function formatearNumero(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? '' : NUMERO_CO.format(valor);
}
