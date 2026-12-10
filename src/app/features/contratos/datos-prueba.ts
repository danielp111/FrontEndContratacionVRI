import { UsuarioActual } from '@core/modelos/usuario-actual';
import { CatalogoItem } from '@features/maestros/catalogos/modelos/catalogo';
import { ClaseContrato } from '@features/maestros/clases-contrato/modelos/clase-contrato';

import {
  Contrato,
  ContratoFila,
  DocumentoPresupuestal,
  Modificacion,
  OpcionSireci,
  Poliza,
} from './modelos/contrato';
import { CampoContrato } from './modelos/observacion';
import { Suspension } from './modelos/suspension';

/** Datos de prueba compartidos por las pruebas de contratos. */

/** Sesiones para las páginas que cambian según el rol (`UsuarioActualService.establecer`). */
export const USUARIO_ADMIN: UsuarioActual = {
  id: 1,
  nombre: 'Administración VRI',
  correo: 'admin@unicauca.edu.co',
  rol: 'ADMIN',
  fotoUrl: null,
  abogadoId: null,
};
export const USUARIO_ABOGADO: UsuarioActual = {
  id: 2,
  nombre: 'Ana Pérez',
  correo: 'ana@unicauca.edu.co',
  rol: 'ABOGADO',
  fotoUrl: null,
  abogadoId: 4,
};

export function contrato(cambios: Partial<Contrato> = {}): Contrato {
  return {
    id: 7,
    numero: '6.1-17.13/024',
    numeroHeredado: null,
    serieCodigo: '6.1-17.13',
    anio: 2026,
    consecutivo: 24,
    estado: 'EN_TRAMITE',
    tipoContratoId: 1,
    tipoContratoNombre: 'Prestación de servicios',
    responsableId: 4,
    responsableNombre: 'Ana Pérez',
    claseContratoId: null,
    claseContratoEtiqueta: null,
    otraClase: null,
    objeto: 'Apoyo a la gestión de proyectos',
    contratistaId: null,
    contratistaNombre: null,
    contratistaDocumento: null,
    ordenadorGastoId: null,
    ordenadorNombre: null,
    ordenadorCedula: null,
    ordenadorCargo: null,
    tipoSeguimientoId: null,
    tipoSeguimientoEtiqueta: null,
    valorSinIva: null,
    iva: null,
    valorInicial: null,
    plazoDias: null,
    numeroPagos: null,
    fechaSuscripcion: null,
    fechaInicio: null,
    fechaTerminacionPactada: null,
    fechaTerminacion: null,
    fechaActaFinal: null,
    motivoAnulacion: null,
    fechaAnulacion: null,
    suspensionVigente: null,
    presupuesto: {
      rubroId: null,
      rubroCodigo: null,
      dependenciaAfectacion: null,
      proyectoId: null,
      proyectoNombre: null,
      paa: null,
      fuenteFinanciacionId: null,
      fuenteFinanciacionEtiqueta: null,
      recursosDeConvenio: null,
      entidadFinanciadoraId: null,
      entidadFinanciadoraNombre: null,
      entidadFinanciadoraNit: null,
      entidadFinanciadoraDv: null,
      dependenciaSolicitanteId: null,
      dependenciaSolicitanteNombre: null,
      naturalezaGasto: null,
      tipoAnticipoId: null,
      tipoAnticipoEtiqueta: null,
      valorAnticipo: null,
      porcentajeAnticipo: null,
      fechaCertificacionPago: null,
    },
    resumen: null,
    observacionesPendientes: 0,
    advertencias: [],
    creadoEn: null,
    actualizadoEn: null,
    ...cambios,
  };
}

export function fila(id: number, numero: string, cambios: Partial<ContratoFila> = {}): ContratoFila {
  return {
    id,
    numero,
    numeroHeredado: null,
    anio: 2026,
    estado: 'EN_TRAMITE',
    tipoContratoNombre: 'Prestación de servicios',
    objeto: 'Apoyo a la gestión',
    contratistaId: null,
    contratistaNombre: null,
    contratistaDocumento: null,
    responsableId: 4,
    responsableNombre: 'Ana Pérez',
    valorInicial: null,
    plazoDias: null,
    fechaSuscripcion: null,
    fechaInicio: null,
    fechaTerminacion: null,
    valorFinal: null,
    saldo: null,
    avanceFisicoReal: null,
    avancePresupuestalReal: null,
    observacionesPendientes: 0,
    ...cambios,
  };
}

export function item(id: number, catalogo: string, codigo: string, codigoSireci: string | null, nombre: string): CatalogoItem {
  return {
    id,
    catalogo,
    codigo,
    codigoSireci,
    nombre,
    etiqueta: codigoSireci ? `${codigoSireci} ${nombre}` : nombre,
    orden: id,
    activo: true,
    creadoEn: null,
    actualizadoEn: null,
  };
}

export const TIPOS_SEGUIMIENTO = [
  item(31, 'TIPO_SEGUIMIENTO', 'INTERVENTOR', '1', 'INTERVENTOR'),
  item(32, 'TIPO_SEGUIMIENTO', 'SUPERVISOR', '2', 'SUPERVISOR'),
  item(33, 'TIPO_SEGUIMIENTO', 'INTERVENTOR_SUPERVISOR', '3', 'INTERVENTOR Y SUPERVISOR'),
];

export const TIPOS_ANTICIPO = [
  item(41, 'TIPO_ANTICIPO', 'ANTICIPO', '1', 'ANTICIPO'),
  item(42, 'TIPO_ANTICIPO', 'PAGO_ANTICIPADO', '2', 'PAGO ANTICIPADO'),
  item(43, 'TIPO_ANTICIPO', 'NO_PACTADO', '3', 'NO PACTADOS'),
];

export const TIPOS_ADICION = [
  item(61, 'TIPO_ADICION', 'VALOR', '1', 'ADICIÓN EN VALOR (DIFERENTE A PRÓRROGAS)'),
  item(62, 'TIPO_ADICION', 'TIEMPO', '2', 'ADICIÓN EN TIEMPO (PRÓRROGAS)'),
  item(63, 'TIPO_ADICION', 'VALOR_TIEMPO', '3', 'ADICIÓN EN VALOR y EN TIEMPO'),
  item(64, 'TIPO_ADICION', 'SIN_ADICION', '4', 'NO SE HA ADICIONADO NI EN VALOR y EN TIEMPO'),
];

/** Adición (otrosí) de prueba: por defecto, en valor. */
export function modificacion(id: number, cambios: Partial<Modificacion> = {}): Modificacion {
  return {
    id,
    tipoAdicionId: 61,
    tipoAdicionCodigo: 'VALOR',
    tipoAdicionEtiqueta: '1 ADICIÓN EN VALOR (DIFERENTE A PRÓRROGAS)',
    valor: 1000000,
    dias: null,
    fecha: '2026-04-15',
    documento: 'Otrosí 1',
    observacion: null,
    advertencias: [],
    ...cambios,
  };
}

/** CDP o RP del contrato. */
export function documento(id: number, cambios: Partial<DocumentoPresupuestal> = {}): DocumentoPresupuestal {
  return { id, numero: `CDP-${id}`, valor: 5000000, fecha: '2026-02-20', advertencias: [], ...cambios };
}

/** La última, inactiva: solo se ofrece en la póliza que ya la tiene. */
export const ASEGURADORAS = [
  item(71, 'ASEGURADORA', 'MUNDIAL', null, 'SEGUROS MUNDIAL'),
  item(72, 'ASEGURADORA', 'ESTADO', null, 'SEGUROS DEL ESTADO'),
  { ...item(73, 'ASEGURADORA', 'ANTIGUA', null, 'ASEGURADORA ANTIGUA'), activo: false },
];

export function poliza(id: number, cambios: Partial<Poliza> = {}): Poliza {
  return {
    id,
    numero: `POL-${id}`,
    aseguradoraId: 71,
    aseguradoraNombre: 'SEGUROS MUNDIAL',
    vigenciaHasta: '2099-12-31',
    tipoGarantiaId: null,
    tipoGarantiaEtiqueta: null,
    riesgoAseguradoId: null,
    riesgoAseguradoEtiqueta: null,
    ...cambios,
  };
}

function opcionSireci(id: number, codigo: number, nombre: string): OpcionSireci {
  return { id, codigo, nombre, etiqueta: `${codigo} ${nombre}` };
}

/** Tipos de garantía del SIRECI (`/api/tipos-garantia`), una muestra. */
export const TIPOS_GARANTIA: OpcionSireci[] = [
  opcionSireci(1, 1, 'PÓLIZA'),
  opcionSireci(2, 2, 'FIDUCIA MERCANTIL EN GARANTÍA'),
  opcionSireci(6, 6, 'NO CONSTITUYÓ GARANTÍAS'),
];

/**
 * Riesgos asegurados del SIRECI (`/api/riesgos-asegurados`), una muestra con los casos difíciles:
 * textos con abreviaturas y espacios dobles a propósito (43) y dos códigos con el mismo nombre (49 y 50).
 */
export const RIESGOS_ASEGURADOS: OpcionSireci[] = [
  opcionSireci(101, 1, 'SERIEDAD DE LA OFERTA'),
  opcionSireci(102, 2, 'CUMPLIMIENTO'),
  opcionSireci(107, 7, 'CALIDAD_CORRECTO FUNCIONAMIENTO DE LOS BIENES SUMISTRADOS'),
  opcionSireci(143, 43, 'CUMPLIM+ BUEN MANEJO_CORRECTA INVER  DL ANTICIPO'),
  opcionSireci(149, 49, 'CUMPLIM+ ESTABIL_CALIDAD D OBRA+ CALIDAD_CORRECTO FUNCIONAM D LOS BIENES SUMIN'),
  opcionSireci(150, 50, 'CUMPLIM+ ESTABIL_CALIDAD D OBRA+ CALIDAD_CORRECTO FUNCIONAM D LOS BIENES SUMIN'),
];

export function suspension(id: number, cambios: Partial<Suspension> = {}): Suspension {
  return {
    id,
    contratoId: 7,
    fechaInicio: '2026-04-01',
    fechaFin: '2026-04-10',
    dias: 10,
    motivo: 'Cierre del laboratorio',
    estadoAnterior: null,
    vigente: false,
    registradaEn: '2026-03-25T10:30:00',
    registradaPor: 1,
    ...cambios,
  };
}

export const FUENTES = [item(51, 'FUENTE_FINANCIACION', 'FUNCIONAMIENTO', null, 'Funcionamiento')];

export function clase(id: number, codigo: number, nombre: string, esOtros = false): ClaseContrato {
  return {
    id,
    codigoSireci: codigo,
    nombre,
    ambito: 'CONTRATO',
    etiqueta: `${codigo} ${nombre}`,
    esOtros,
    activo: true,
    creadoEn: null,
    actualizadoEn: null,
  };
}

export const CLASES = [
  clase(23, 23, 'PRESTACIÓN DE SERVICIOS'),
  clase(30, 30, 'OTROS', true),
  { ...clase(101, 1, 'CONTRATO / CONVENIO INTERADMINISTRATIVO'), ambito: 'CONVENIO' as const },
  { ...clase(102, 2, 'CONVENIO DE COOPERACIÓN (NACIONAL / INTERNACIONAL)'), ambito: 'CONVENIO' as const },
];

export const CAMPOS: CampoContrato[] = [
  { codigo: 'OBJETO', etiqueta: 'Objeto del contrato' },
  { codigo: 'VALOR_SIN_IVA', etiqueta: 'Valor sin IVA' },
  { codigo: 'FECHA_SUSCRIPCION', etiqueta: 'Fecha de suscripción' },
];
