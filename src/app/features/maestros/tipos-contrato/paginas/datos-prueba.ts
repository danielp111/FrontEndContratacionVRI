import { Consecutivo, SerieDocumental, TipoContrato } from '../modelos/tipo-contrato';

/** Datos de prueba compartidos por las pruebas de tipos de contrato y series. */
export function serie(id: number, codigo: string, activo = true, codigoEditable = true): SerieDocumental {
  return {
    id,
    codigo,
    esConvenio: codigo.startsWith('6.1-18.'),
    activo,
    codigoEditable,
    creadoEn: null,
    actualizadoEn: null,
  };
}

export function tipo(id: number, nombre: string, s: SerieDocumental, activo = true, editable = true): TipoContrato {
  return {
    id,
    nombre,
    serieId: s.id,
    serieCodigo: s.codigo,
    esConvenio: s.esConvenio,
    activo,
    nombreYSerieEditables: editable,
    creadoEn: null,
    actualizadoEn: null,
  };
}

export function consecutivo(s: SerieDocumental, anio: number, ultimo: number): Consecutivo {
  return {
    serieId: s.id,
    serieCodigo: s.codigo,
    anio,
    ultimoNumero: ultimo,
    siguienteNumero: `${s.codigo}/${String(ultimo + 1).padStart(3, '0')}`,
  };
}

export const OPS_SERIE = serie(1, '6.1-17.13');
export const PRACTICAS = serie(3, '6.1-17.3');
export const CONVENIO_MARCO = serie(15, '6.1-18.3');
