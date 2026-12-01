/**
 * Terceros: contratistas, supervisores, interventores, ordenadores, directores de proyecto y
 * entidades financiadoras (dominio `tercero` del backend, `/api/terceros`).
 */

/** Columna discriminadora del backend: no cambia después de crear el tercero. */
export type Naturaleza = 'NATURAL' | 'JURIDICA';

export const ETIQUETAS_NATURALEZA: Readonly<Record<Naturaleza, string>> = {
  NATURAL: 'Persona natural',
  JURIDICA: 'Persona jurídica',
};

/** Campos comunes de `TerceroDTORespuesta`. */
interface TerceroBase {
  id: number;
  tipoIdentificacionId: number;
  /** "3 CÉDULA DE CIUDADANÍA". */
  tipoIdentificacionEtiqueta: string;
  numeroDocumento: string;
  /** Dígito de verificación DIAN: solo para NIT; lo calcula el backend. */
  dv: string | null;
  /** Nombres + apellidos o razón social: lo arma el backend. */
  nombreCompleto: string;
  correo: string | null;
  direccion: string | null;
  telefono: string | null;
  celular: string | null;
  activo: boolean;
  creadoEn: string | null;
  actualizadoEn: string | null;
}

export interface PersonaNatural extends TerceroBase {
  naturaleza: 'NATURAL';
  nombres: string;
  apellidos: string;
  /** AAAA-MM-DD. */
  fechaNacimiento: string | null;
  ciudadNacimiento: string | null;
  /** AAAA-MM-DD. */
  fechaExpedicion: string | null;
  lugarExpedicion: string | null;
  profesion: string | null;
  tarjetaProfesional: string | null;
  entidadTarjeta: string | null;
  correoInstitucional: string | null;
}

export interface PersonaJuridica extends TerceroBase {
  naturaleza: 'JURIDICA';
  razonSocial: string;
  esConsorcioUnionTemporal: boolean;
  representanteLegalId: number | null;
  representanteLegalNombre: string | null;
  representanteLegalDocumento: string | null;
}

/** `GET /api/terceros/{id}`: la forma depende de `naturaleza`. */
export type Tercero = PersonaNatural | PersonaJuridica;

/** Fila de la búsqueda paginada (`TerceroResumenDTORespuesta`). */
export interface TerceroResumen {
  id: number;
  naturaleza: Naturaleza;
  tipoIdentificacionEtiqueta: string;
  numeroDocumento: string;
  dv: string | null;
  nombreCompleto: string;
  activo: boolean;
}

/** Filtros de `GET /api/terceros`. Documento es prefijo; nombre, contenido. */
export interface FiltroTerceros {
  documento?: string;
  nombre?: string;
  naturaleza?: Naturaleza;
  activo?: boolean;
  pagina: number;
  tamanio: number;
}

/** `TerceroDTOPeticion`: dv, naturaleza, nombre completo y activo no se envían. */
interface TerceroPeticionBase {
  tipoIdentificacionId: number;
  numeroDocumento: string;
  correo: string | null;
  direccion: string | null;
  telefono: string | null;
  celular: string | null;
}

export interface PersonaNaturalPeticion extends TerceroPeticionBase {
  nombres: string;
  apellidos: string;
  fechaNacimiento: string | null;
  ciudadNacimiento: string | null;
  fechaExpedicion: string | null;
  lugarExpedicion: string | null;
  profesion: string | null;
  tarjetaProfesional: string | null;
  entidadTarjeta: string | null;
  correoInstitucional: string | null;
}

export interface PersonaJuridicaPeticion extends TerceroPeticionBase {
  razonSocial: string;
  representanteLegalId: number | null;
  esConsorcioUnionTemporal: boolean;
}

/** Persona elegida en un buscador (representante legal, y luego director o supervisor). */
export interface PersonaElegida {
  id: number;
  nombre: string;
  documento: string;
}

/** Límites de los DTOPeticion del backend. */
export const LIMITES = {
  numeroDocumento: 20,
  correo: 120,
  direccion: 200,
  telefono: 20,
  celular: 20,
  nombres: 100,
  apellidos: 100,
  ciudadNacimiento: 80,
  lugarExpedicion: 80,
  profesion: 120,
  tarjetaProfesional: 40,
  entidadTarjeta: 120,
  correoInstitucional: 120,
  razonSocial: 200,
} as const;

/** Código mnemónico del tipo de identificación NIT (`vri.tipo-identificacion.codigo-nit`). */
export const CODIGO_NIT = 'NIT';

export const PATRON_DOCUMENTO = /^[0-9A-Za-z-]+$/;
export const PATRON_TELEFONO = /^[0-9+() -]*$/;

const PESOS_DIAN = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

/** El NIT va sin DV: solo dígitos, de 1 a 15. */
export const PATRON_NIT = new RegExp(`^\\d{1,${PESOS_DIAN.length}}$`);

/**
 * Dígito de verificación del NIT según la DIAN (módulo 11), igual que `DigitoVerificacionDian` del
 * backend. Solo se muestra mientras se escribe: el que se guarda lo calcula el backend.
 * Devuelve null si el texto no es un NIT válido.
 */
export function calcularDv(nit: string): number | null {
  const limpio = nit.trim();
  if (!PATRON_NIT.test(limpio)) {
    return null;
  }
  let suma = 0;
  for (let i = 0; i < limpio.length; i++) {
    suma += Number(limpio.charAt(limpio.length - 1 - i)) * PESOS_DIAN[i];
  }
  const residuo = suma % 11;
  return residuo > 1 ? 11 - residuo : residuo;
}

/** Edad cumplida en años a la fecha `hoy`, o null sin fecha de nacimiento (AAAA-MM-DD). */
export function calcularEdad(fechaNacimiento: string | null, hoy: Date = new Date()): number | null {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaNacimiento ?? '');
  if (!partes) {
    return null;
  }
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  let edad = hoy.getFullYear() - anio;
  const mesHoy = hoy.getMonth() + 1;
  if (mesHoy < mes || (mesHoy === mes && hoy.getDate() < dia)) {
    edad--;
  }
  return edad >= 0 ? edad : null;
}

/** Fecha local de hoy en AAAA-MM-DD, para comparar con los campos de fecha. */
export function hoyIso(hoy: Date = new Date()): string {
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

/** Documento para mostrar: con DV si lo tiene ("900123456-8"). */
export function documentoConDv(numero: string, dv: string | null): string {
  return dv ? `${numero}-${dv}` : numero;
}

/**
 * La búsqueda del listado usa un solo campo: si empieza por un dígito se busca como inicio del
 * documento; si no, como parte del nombre.
 */
export function separarBusqueda(texto: string): { documento?: string; nombre?: string } {
  const limpio = texto.trim();
  if (limpio === '') {
    return {};
  }
  return /^\d/.test(limpio) ? { documento: limpio.toUpperCase() } : { nombre: limpio };
}
