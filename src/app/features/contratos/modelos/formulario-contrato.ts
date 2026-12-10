import { FormControl, FormGroup, ValidatorFn, Validators } from '@angular/forms';

import { OpcionBusqueda } from '@shared/componentes/selector-busqueda/selector-busqueda.component';
import { formatearFecha, formatearPesos } from '@shared/utilidades/formato';
import { pesosEnteros, entero, textoONulo, textoRecortado } from '@shared/utilidades/validadores';

import {
  ANTICIPO_NO_PACTADO,
  CierrePeticion,
  Contrato,
  ContratoPeticion,
  LIMITES_CONTRATO,
  NaturalezaGasto,
  RolSeguimiento,
  valorInicial,
} from './contrato';

/**
 * Formulario del expediente del contrato. Los nombres de los controles son los del backend, salvo
 * las relaciones que se eligen con buscador (contratista, rubro, proyecto, entidad), que guardan la
 * opción elegida (id y textos) en lugar del id.
 */
export function crearFormularioContrato() {
  const numero = (validadores: ValidatorFn[] = []) => new FormControl<number | null>(null, validadores);
  const id = () => new FormControl<number | null>(null);
  const fecha = () => new FormControl('', { nonNullable: true });
  const opcion = () => new FormControl<OpcionBusqueda | null>(null);
  const dinero = [Validators.min(0), Validators.max(LIMITES_CONTRATO.valorMaximo), pesosEnteros];

  return new FormGroup(
    {
      responsableId: new FormControl<number | null>(null, Validators.required),
      claseContratoId: id(),
      otraClase: new FormControl('', {
        nonNullable: true,
        validators: textoRecortado({ obligatorio: false, max: LIMITES_CONTRATO.otraClase }),
      }),
      objeto: new FormControl('', {
        nonNullable: true,
        validators: textoRecortado({ obligatorio: true, max: LIMITES_CONTRATO.objeto }),
      }),
      contratista: opcion(),
      ordenadorGastoId: id(),
      tipoSeguimientoId: id(),
      valorSinIva: numero(dinero),
      iva: numero(dinero),
      plazoDias: numero([Validators.min(1), entero]),
      numeroPagos: numero([Validators.min(0), Validators.max(LIMITES_CONTRATO.numeroPagos), entero]),
      fechaSuscripcion: fecha(),
      fechaInicio: fecha(),
      fechaTerminacionPactada: fecha(),
      fechaTerminacion: fecha(),
      fechaActaFinal: fecha(),
      fechaCertificacionPago: fecha(),
      rubro: opcion(),
      proyecto: opcion(),
      paa: new FormControl('', {
        nonNullable: true,
        validators: textoRecortado({ obligatorio: false, max: LIMITES_CONTRATO.paa }),
      }),
      fuenteFinanciacionId: id(),
      recursosDeConvenio: new FormControl<boolean | null>(null),
      entidadFinanciadora: opcion(),
      dependenciaSolicitanteId: id(),
      naturalezaGasto: new FormControl<NaturalezaGasto | null>(null),
      tipoAnticipoId: id(),
      valorAnticipo: numero(dinero),
    },
  );
}

export type FormularioContrato = ReturnType<typeof crearFormularioContrato>;
export type ValoresContrato = ReturnType<FormularioContrato['getRawValue']>;
export type CampoFormulario = keyof FormularioContrato['controls'];

// --------------------------------------------------------------------------- contrato ↔ formulario

/** Valores del formulario a partir del contrato guardado. */
export function valoresDesdeContrato(c: Contrato): ValoresContrato {
  const p = c.presupuesto;
  return {
    responsableId: c.responsableId,
    claseContratoId: c.claseContratoId,
    otraClase: c.otraClase ?? '',
    objeto: c.objeto,
    contratista: c.contratistaId
      ? { id: c.contratistaId, texto: c.contratistaNombre ?? '', detalle: `Documento ${c.contratistaDocumento ?? ''}` }
      : null,
    ordenadorGastoId: c.ordenadorGastoId,
    tipoSeguimientoId: c.tipoSeguimientoId,
    valorSinIva: c.valorSinIva,
    iva: c.iva,
    plazoDias: c.plazoDias,
    numeroPagos: c.numeroPagos,
    fechaSuscripcion: c.fechaSuscripcion ?? '',
    fechaInicio: c.fechaInicio ?? '',
    fechaTerminacionPactada: c.fechaTerminacionPactada ?? '',
    fechaTerminacion: c.fechaTerminacion ?? '',
    fechaActaFinal: c.fechaActaFinal ?? '',
    fechaCertificacionPago: p.fechaCertificacionPago ?? '',
    rubro: p.rubroId
      ? { id: p.rubroId, texto: `${p.rubroCodigo} - ${p.dependenciaAfectacion}`, extra: p.dependenciaAfectacion }
      : null,
    proyecto: p.proyectoId ? { id: p.proyectoId, texto: `${p.proyectoId} - ${p.proyectoNombre}` } : null,
    paa: p.paa ?? '',
    fuenteFinanciacionId: p.fuenteFinanciacionId,
    recursosDeConvenio: p.recursosDeConvenio,
    entidadFinanciadora: p.entidadFinanciadoraId
      ? {
          id: p.entidadFinanciadoraId,
          texto: p.entidadFinanciadoraNombre ?? '',
          detalle: `NIT ${p.entidadFinanciadoraNit}${p.entidadFinanciadoraDv ? '-' + p.entidadFinanciadoraDv : ''}`,
        }
      : null,
    dependenciaSolicitanteId: p.dependenciaSolicitanteId,
    naturalezaGasto: p.naturalezaGasto,
    tipoAnticipoId: p.tipoAnticipoId,
    valorAnticipo: p.valorAnticipo,
  };
}

const numeroONulo = (v: number | string | null | undefined): number | null =>
  v === null || v === undefined || v === '' ? null : Number(v);

/** Cuerpo del `PUT /api/contratos/{id}` (formulario completo). */
export function aPeticion(v: ValoresContrato): ContratoPeticion {
  return {
    responsableId: Number(v.responsableId),
    claseContratoId: numeroONulo(v.claseContratoId),
    otraClase: textoONulo(v.otraClase),
    objeto: v.objeto.trim(),
    contratistaId: v.contratista?.id ?? null,
    ordenadorGastoId: numeroONulo(v.ordenadorGastoId),
    tipoSeguimientoId: numeroONulo(v.tipoSeguimientoId),
    valorSinIva: numeroONulo(v.valorSinIva),
    iva: numeroONulo(v.iva),
    plazoDias: numeroONulo(v.plazoDias),
    numeroPagos: numeroONulo(v.numeroPagos),
    fechaSuscripcion: v.fechaSuscripcion || null,
    fechaInicio: v.fechaInicio || null,
    fechaTerminacionPactada: v.fechaTerminacionPactada || null,
    fechaTerminacion: v.fechaTerminacion || null,
    presupuesto: {
      rubroId: v.rubro?.id ?? null,
      proyectoId: v.proyecto?.id ?? null,
      paa: textoONulo(v.paa),
      fuenteFinanciacionId: numeroONulo(v.fuenteFinanciacionId),
      recursosDeConvenio: v.recursosDeConvenio,
      entidadFinanciadoraId: v.recursosDeConvenio ? (v.entidadFinanciadora?.id ?? null) : null,
      dependenciaSolicitanteId: numeroONulo(v.dependenciaSolicitanteId),
      naturalezaGasto: v.naturalezaGasto,
      tipoAnticipoId: numeroONulo(v.tipoAnticipoId),
      valorAnticipo: numeroONulo(v.valorAnticipo),
    },
  };
}

/** Cuerpo del `PATCH /api/contratos/{id}/cierre`. */
export function aCierre(v: ValoresContrato): CierrePeticion {
  return {
    fechaTerminacion: v.fechaTerminacion || null,
    fechaActaFinal: v.fechaActaFinal || null,
    fechaCertificacionPago: v.fechaCertificacionPago || null,
  };
}

// --------------------------------------------------------------------------- reglas

/** Lo que las reglas necesitan saber además de los valores. */
export interface ContextoReglas {
  anio: number;
  /** ¿La clase elegida es "30 OTROS"? */
  esOtros(claseId: number | null): boolean;
  /** Código del ítem de anticipo (NO_PACTADO, ANTICIPO…). */
  codigoAnticipo(tipoAnticipoId: number | null): string | null;
  /** Roles que exige el tipo de seguimiento y aún no tienen ningún periodo registrado. */
  rolesFaltantes(): RolSeguimiento[];
  /** ¿Falta registrar el CDP? La suscripción exige al menos uno. */
  faltaCdp(): boolean;
  /** ¿Falta registrar el RP? El inicio exige al menos uno. */
  faltaRp(): boolean;
  /** ¿Falta registrar el código UNSPSC? La suscripción exige al menos uno. */
  faltaUnspsc(): boolean;
  /** Pagos ya registrados: el número de pagos pactados no puede quedar por debajo. Sin el dato, no se valida. */
  pagosRegistrados?(): number;
}

/** Requisitos para registrar la suscripción (`validarSuscripcionCompleta` del backend). */
export const REQUISITOS_SUSCRIPCION: readonly { campo: CampoFormulario; etiqueta: string }[] = [
  { campo: 'claseContratoId', etiqueta: 'clase de contrato' },
  { campo: 'contratista', etiqueta: 'contratista' },
  { campo: 'ordenadorGastoId', etiqueta: 'ordenador del gasto' },
  { campo: 'tipoSeguimientoId', etiqueta: 'tipo de seguimiento' },
  { campo: 'valorSinIva', etiqueta: 'valor sin IVA' },
  { campo: 'iva', etiqueta: 'IVA' },
  { campo: 'plazoDias', etiqueta: 'plazo' },
  { campo: 'rubro', etiqueta: 'código de afectación presupuestal' },
  { campo: 'fuenteFinanciacionId', etiqueta: 'fuente de financiación' },
  { campo: 'tipoAnticipoId', etiqueta: 'tipo de anticipo' },
  { campo: 'dependenciaSolicitanteId', etiqueta: 'dependencia que solicita' },
];

const vacio = (valor: unknown) => valor === null || valor === undefined || valor === '';

/** Lo que falta para registrar la suscripción, con los nombres y en el orden que usa el backend. */
export function faltantesSuscripcion(
  v: ValoresContrato,
  rolesFaltantes: RolSeguimiento[],
  faltan: { cdp: boolean; unspsc: boolean },
): string[] {
  return [
    ...REQUISITOS_SUSCRIPCION.filter((r) => vacio(v[r.campo])).map((r) => r.etiqueta),
    ...(faltan.cdp ? ['CDP'] : []),
    ...(faltan.unspsc ? ['código UNSPSC'] : []),
    ...rolesFaltantes.map((rol) => rol.toLowerCase()),
  ];
}

/** Errores de las reglas que cruzan campos: campo → mensaje (`seguimiento` para supervisor/interventor). */
export type ErroresReglas = Partial<Record<CampoFormulario | 'seguimiento', string>>;

/**
 * Reglas condicionales del backend, repetidas aquí para avisar antes de guardar. El backend las
 * vuelve a validar: es la fuente de verdad.
 */
export function evaluarReglas(v: ValoresContrato, ctx: ContextoReglas): ErroresReglas {
  const errores: ErroresReglas = {};

  if (ctx.esOtros(v.claseContratoId) && vacio(v.otraClase.trim())) {
    errores.otraClase = 'Describa la otra clase de contrato: la clase elegida es 30 OTROS.';
  }

  if (v.recursosDeConvenio === true && !v.entidadFinanciadora) {
    errores.entidadFinanciadora = 'Elija la entidad de donde provienen los recursos.';
  }

  const codigoAnticipo = ctx.codigoAnticipo(v.tipoAnticipoId);
  if (codigoAnticipo && codigoAnticipo !== ANTICIPO_NO_PACTADO) {
    const inicial = valorInicial(v.valorSinIva, v.iva);
    if (vacio(v.valorAnticipo) || v.valorAnticipo === 0) {
      errores.valorAnticipo = 'Escriba el valor del anticipo.';
    } else if (inicial !== null && v.valorAnticipo! > inicial) {
      errores.valorAnticipo = `El anticipo no puede superar el valor inicial (${formatearPesos(inicial)}).`;
    }
  }

  if (v.fechaSuscripcion && Number(v.fechaSuscripcion.slice(0, 4)) !== ctx.anio) {
    errores.fechaSuscripcion = `La fecha de suscripción debe estar dentro de la vigencia ${ctx.anio}.`;
  }
  encadenar(errores, v, 'fechaInicio', 'fechaSuscripcion', 'la suscripción');
  encadenar(errores, v, 'fechaTerminacionPactada', 'fechaInicio', 'el inicio');
  encadenar(errores, v, 'fechaTerminacion', 'fechaInicio', 'el inicio');
  encadenar(errores, v, 'fechaActaFinal', 'fechaTerminacion', 'la terminación efectiva');

  if (v.fechaSuscripcion) {
    for (const r of REQUISITOS_SUSCRIPCION) {
      if (vacio(v[r.campo]) && !errores[r.campo]) {
        errores[r.campo] = 'Es obligatorio para registrar la suscripción.';
      }
    }
    const roles = ctx.rolesFaltantes();
    if (roles.length) {
      errores.seguimiento = `Para registrar la suscripción falta registrar ${roles
        .map((r) => (r === 'SUPERVISOR' ? 'al supervisor' : 'al interventor'))
        .join(' y ')}.`;
    }
    const documentos = mensajeDocumentosSuscripcion(ctx.faltaCdp(), ctx.faltaUnspsc());
    if (documentos && !errores.fechaSuscripcion) {
      errores.fechaSuscripcion = documentos;
    }
  }
  const pagos = ctx.pagosRegistrados?.() ?? 0;
  if (pagos > 0 && (vacio(v.numeroPagos) || v.numeroPagos! < pagos)) {
    errores.numeroPagos = `Ya hay ${pagos} ${pagos === 1 ? 'pago registrado' : 'pagos registrados'}: el número de pagos pactados no puede ser menor que ${pagos}.`;
  }

  if (v.fechaInicio && ctx.faltaRp() && !errores.fechaInicio) {
    errores.fechaInicio = 'El inicio exige al menos un RP: regístrelo en la sección Presupuesto.';
  }
  return errores;
}

/** Qué falta registrar en las listas del expediente para suscribir, y dónde. */
function mensajeDocumentosSuscripcion(faltaCdp: boolean, faltaUnspsc: boolean): string | null {
  if (faltaCdp && faltaUnspsc) {
    return 'La suscripción exige al menos un CDP (sección Presupuesto) y un código UNSPSC (sección Datos generales).';
  }
  if (faltaCdp) {
    return 'La suscripción exige al menos un CDP: regístrelo en la sección Presupuesto.';
  }
  return faltaUnspsc ? 'La suscripción exige al menos un código UNSPSC: agréguelo en la sección Datos generales.' : null;
}

function encadenar(
  errores: ErroresReglas,
  v: ValoresContrato,
  campo: 'fechaInicio' | 'fechaTerminacionPactada' | 'fechaTerminacion' | 'fechaActaFinal',
  anterior: 'fechaSuscripcion' | 'fechaInicio' | 'fechaTerminacion',
  nombreAnterior: string,
): void {
  if (!v[campo]) {
    return;
  }
  if (!v[anterior]) {
    errores[campo] = `Registre primero la fecha de ${nombreAnterior.replace(/^(la|el) /, '')}.`;
  } else if (v[campo] < v[anterior]) {
    // "a el inicio" se contrae: "al inicio".
    const destino = nombreAnterior.startsWith('el ') ? `al ${nombreAnterior.slice(3)}` : `a ${nombreAnterior}`;
    errores[campo] = `No puede ser anterior ${destino} (${formatearFecha(v[anterior])}).`;
  }
}

// --------------------------------------------------------------------------- errores del backend

/** Nombre del campo en el backend (`presupuesto.rubroId`) → control del formulario. */
const CLAVES_BACKEND: Record<string, CampoFormulario> = {
  contratistaId: 'contratista',
  rubroId: 'rubro',
  proyectoId: 'proyecto',
  entidadFinanciadoraId: 'entidadFinanciadora',
};

export function campoDeClave(clave: string): CampoFormulario | null {
  const ultima = clave.split('.').pop() ?? '';
  const campo = (CLAVES_BACKEND[ultima] ?? ultima) as CampoFormulario;
  return CAMPOS_FORMULARIO.has(campo) ? campo : null;
}

const CAMPOS_FORMULARIO = new Set<string>(Object.keys(crearFormularioContrato().controls));

/**
 * Nombre de la fecha en los mensajes del backend ("La fecha de vencimiento del plazo exige…") → control.
 * Se conservan los nombres anteriores ("terminación pactada") por si responde un backend sin actualizar.
 */
const POR_FECHA: Record<string, CampoFormulario> = {
  suscripción: 'fechaSuscripcion',
  inicio: 'fechaInicio',
  'vencimiento del plazo': 'fechaTerminacionPactada',
  'terminación pactada': 'fechaTerminacionPactada',
  'terminación efectiva': 'fechaTerminacion',
  terminación: 'fechaTerminacion',
  'acta final': 'fechaActaFinal',
};

/** Reconoce el campo de un error de regla de negocio por su texto (el backend no lo indica). */
const PATRONES: readonly [RegExp, CampoFormulario | 'seguimiento'][] = [
  [/acta final faltan pagos/, 'fechaActaFinal'],
  [/otra clase/, 'otraClase'],
  [/clase/, 'claseContratoId'],
  [/entidad de donde provienen/, 'entidadFinanciadora'],
  [/anticipo/, 'valorAnticipo'],
  [/ordenador|periodo/, 'ordenadorGastoId'],
  [/tipo de seguimiento/, 'tipoSeguimientoId'],
  [/supervisor|interventor/, 'seguimiento'],
  [/contratista/, 'contratista'],
  [/rubro|afectación/, 'rubro'],
  [/proyecto/, 'proyecto'],
  [/dependencia/, 'dependenciaSolicitanteId'],
  [/fuente de financiación/, 'fuenteFinanciacionId'],
  [/saldo/, 'valorSinIva'],
  [/abogado|responsable/, 'responsableId'],
];

export function campoDeMensaje(mensaje: string): CampoFormulario | 'seguimiento' | null {
  const m = mensaje.toLowerCase();
  const fecha = /^la fecha de (suscripción|inicio|vencimiento del plazo|terminación pactada|terminación efectiva|terminación|acta final)/.exec(m);
  if (fecha) {
    return POR_FECHA[fecha[1]];
  }
  return PATRONES.find(([patron]) => patron.test(m))?.[1] ?? null;
}

/** "Para registrar la suscripción faltan: contratista, plazo, supervisor" → campos. */
export function camposFaltantesDeMensaje(mensaje: string): (CampoFormulario | 'seguimiento')[] | null {
  const partes = /para registrar la suscripción faltan: (.+)$/i.exec(mensaje);
  if (!partes) {
    return null;
  }
  return partes[1].split(',').flatMap((nombre) => {
    const limpio = nombre.trim().toLowerCase();
    if (limpio === 'supervisor' || limpio === 'interventor') {
      return ['seguimiento' as const];
    }
    const requisito = REQUISITOS_SUSCRIPCION.find((r) => r.etiqueta.toLowerCase() === limpio);
    return requisito ? [requisito.campo] : [];
  });
}
