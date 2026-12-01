import { CatalogoItem } from '@features/maestros/catalogos/modelos/catalogo';
import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';

import { PersonaJuridica, PersonaNatural, TerceroResumen } from '../modelos/tercero';

/** Datos de prueba compartidos por las pruebas de terceros. */
function item(id: number, codigo: string, codigoSireci: string, nombre: string, activo = true): CatalogoItem {
  return {
    id,
    catalogo: 'TIPO_IDENTIFICACION',
    codigo,
    codigoSireci,
    nombre,
    etiqueta: `${codigoSireci} ${nombre}`,
    orden: Number(codigoSireci),
    activo,
    creadoEn: null,
    actualizadoEn: null,
  };
}

export const NIT = item(2, 'NIT', '1', 'NIT');
export const CC = item(1, 'CC', '3', 'CÉDULA DE CIUDADANÍA');
export const TIPOS = [NIT, item(3, 'RUT', '2', 'RUT - REGISTRO ÚNICO TRIBUTARIO'), CC, item(4, 'CE', '4', 'CÉDULA DE EXTRANJERÍA', false)];

export function resumen(id: number, nombre: string, naturaleza: 'NATURAL' | 'JURIDICA' = 'NATURAL', activo = true): TerceroResumen {
  return {
    id,
    naturaleza,
    tipoIdentificacionEtiqueta: naturaleza === 'NATURAL' ? CC.etiqueta : NIT.etiqueta,
    numeroDocumento: String(1000 + id),
    dv: naturaleza === 'NATURAL' ? null : '7',
    nombreCompleto: nombre,
    activo,
  };
}

export function pagina<T>(contenido: T[], total = contenido.length, tamanio = 20): PaginaRespuesta<T> {
  const totalPaginas = Math.ceil(total / tamanio);
  return { contenido, pagina: 0, tamanio, totalElementos: total, totalPaginas, primera: true, ultima: totalPaginas <= 1 };
}

export const ANA: PersonaNatural = {
  id: 7,
  naturaleza: 'NATURAL',
  tipoIdentificacionId: CC.id,
  tipoIdentificacionEtiqueta: CC.etiqueta,
  numeroDocumento: '1061700',
  dv: null,
  nombreCompleto: 'Ana Muñoz',
  correo: 'ana@correo.com',
  direccion: null,
  telefono: null,
  celular: '300 123 4567',
  activo: true,
  creadoEn: '2026-11-29T10:00:00',
  actualizadoEn: null,
  nombres: 'Ana',
  apellidos: 'Muñoz',
  fechaNacimiento: '1990-05-20',
  ciudadNacimiento: 'Popayán',
  fechaExpedicion: '2008-06-01',
  lugarExpedicion: 'Popayán',
  profesion: 'Abogada',
  tarjetaProfesional: null,
  entidadTarjeta: null,
  correoInstitucional: null,
};

export const EMPRESA: PersonaJuridica = {
  id: 9,
  naturaleza: 'JURIDICA',
  tipoIdentificacionId: NIT.id,
  tipoIdentificacionEtiqueta: NIT.etiqueta,
  numeroDocumento: '900123456',
  dv: '8',
  nombreCompleto: 'Soluciones SAS',
  correo: null,
  direccion: null,
  telefono: null,
  celular: null,
  activo: true,
  creadoEn: null,
  actualizadoEn: null,
  razonSocial: 'Soluciones SAS',
  esConsorcioUnionTemporal: false,
  representanteLegalId: 7,
  representanteLegalNombre: 'Ana Muñoz',
  representanteLegalDocumento: '1061700',
};
