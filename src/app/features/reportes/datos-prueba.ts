import { FilaSireci, IdentificacionSireci, PeriodoSireci } from './modelos/reporte-sireci';

/** Mes actual y anterior según el reloj: las reglas de generar dependen de la fecha de hoy. */
const hoy = new Date();
export const ACTUAL = { anio: hoy.getFullYear(), mes: hoy.getMonth() + 1 };
export const ANTERIOR = ACTUAL.mes === 1 ? { anio: ACTUAL.anio - 1, mes: 12 } : { anio: ACTUAL.anio, mes: ACTUAL.mes - 1 };
export const ANTEANTERIOR =
  ANTERIOR.mes === 1 ? { anio: ANTERIOR.anio - 1, mes: 12 } : { anio: ANTERIOR.anio, mes: ANTERIOR.mes - 1 };

const ultimoDia = (anio: number, mes: number) =>
  `${anio}-${String(mes).padStart(2, '0')}-${new Date(anio, mes, 0).getDate()}`;

export function periodoSireci(p: { anio: number; mes: number }, cambios: Partial<PeriodoSireci> = {}): PeriodoSireci {
  return {
    anio: p.anio,
    mes: p.mes,
    fechaCorte: ultimoDia(p.anio, p.mes),
    fechaGeneracion: `${ultimoDia(p.anio, p.mes)}T16:30:00`,
    contratos: 128,
    convenios: 3,
    formulario: null,
    advertencias: null,
    filas: null,
    ...cambios,
  };
}

const persona = (cambios: Partial<IdentificacionSireci> = {}): IdentificacionSireci => ({
  tipoIdentificacion: '3 CÉDULA DE CIUDADANÍA',
  cedulaRut: null,
  nit: null,
  dv: null,
  dvTexto: null,
  cedulaExtranjeria: null,
  nombre: null,
  ...cambios,
});

const SIN_SEGUIMIENTO = persona({ tipoIdentificacion: '5 NO SE TIENE ESTE TIPO DE SEGUIMIENTO EN EL CONTRATO' });

export function filaSireci(posicion: number, cambios: Partial<FilaSireci> = {}): FilaSireci {
  return {
    contratoId: 100 + posicion,
    posicion,
    numeroContrato: `6.1-17.13/${String(posicion).padStart(3, '0')}`,
    fechaSuscripcion: '2026-01-02',
    ordenadorNombre: 'FRANCISCO JOSE PINO CORREA',
    ordenadorCedula: '76314448',
    ordenadorCargo: 'Vicerrector de Investigaciones',
    vecesReportado: 1,
    vecesReportadoTexto: '1 PRIMER VEZ',
    claseContrato: '23 PRESTACIÓN DE SERVICIOS',
    otraClase: null,
    objeto: 'Prestar servicios profesionales de apoyo a la investigación.',
    valorInicial: 10000000,
    recursosDeConvenio: false,
    recursosDeConvenioTexto: '2 NO',
    entidadNit: null,
    entidadDv: null,
    entidadDvTexto: null,
    contratistaNaturaleza: '1 PERSONA NATURAL',
    contratista: persona({ cedulaRut: '1061111111', dv: '5', dvTexto: '6 DV 5', nombre: 'Ana María Gómez López' }),
    tipoSeguimiento: '2 SUPERVISOR',
    interventor: SIN_SEGUIMIENTO,
    supervisor: persona({ cedulaRut: '1062222222', dv: '1', dvTexto: '2 DV 1', nombre: 'Pedro Pérez' }),
    plazoDias: 120,
    tipoAnticipo: '3 NO PACTADOS',
    valorAnticipo: 0,
    tipoAdicion: '4 NO SE HA ADICIONADO NI EN VALOR y EN TIEMPO',
    adicionesValor: 0,
    adicionesDias: 0,
    fechaInicio: '2026-01-05',
    fechaTerminacion: '2026-05-04',
    fechaLiquidacion: null,
    avanceFisicoProgramado: 100,
    avanceFisicoReal: 50,
    avancePresupuestalProgramado: 100,
    avancePresupuestalReal: 50,
    observaciones: null,
    valorTotal: null,
    entidadNombre: null,
    garantiaTipo: null,
    garantiaRiesgos: null,
    ...cambios,
  };
}

/** Fila del F5.4: un convenio con la DIAN, valor total con una adición y una póliza. */
export function filaConvenio(posicion: number, cambios: Partial<FilaSireci> = {}): FilaSireci {
  return filaSireci(posicion, {
    contratoId: 900 + posicion,
    numeroContrato: `6.1-18.1/${String(posicion).padStart(3, '0')}`,
    claseContrato: '1 CONTRATO / CONVENIO INTERADMINISTRATIVO',
    objeto: 'Aunar esfuerzos para la investigación conjunta.',
    contratista: persona({ tipoIdentificacion: null }),
    contratistaNaturaleza: null,
    recursosDeConvenio: null,
    recursosDeConvenioTexto: null,
    tipoAnticipo: null,
    valorAnticipo: null,
    entidadNit: '800197268',
    entidadDv: '4',
    entidadDvTexto: '5 DV 4',
    entidadNombre: 'DIAN',
    valorTotal: 12500000,
    adicionesValor: 2500000,
    tipoAdicion: '1 ADICIÓN EN VALOR (DIFERENTE A PRÓRROGAS)',
    garantiaTipo: '1 PÓLIZA',
    garantiaRiesgos: '2 CUMPLIMIENTO',
    ...cambios,
  });
}
