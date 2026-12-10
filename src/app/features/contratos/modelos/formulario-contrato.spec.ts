import { contrato } from '../datos-prueba';
import { terminacionPactadaSugerida } from './contrato';
import {
  ContextoReglas,
  aPeticion,
  campoDeClave,
  campoDeMensaje,
  camposFaltantesDeMensaje,
  evaluarReglas,
  faltantesSuscripcion,
  valoresDesdeContrato,
} from './formulario-contrato';

describe('formulario del contrato', () => {
  const contexto = (cambios: Partial<ContextoReglas> = {}): ContextoReglas => ({
    anio: 2026,
    esOtros: (id) => id === 30,
    codigoAnticipo: (id) => ({ 41: 'ANTICIPO', 43: 'NO_PACTADO' })[id ?? 0] ?? null,
    rolesFaltantes: () => [],
    faltaCdp: () => false,
    faltaRp: () => false,
    faltaUnspsc: () => false,
    ...cambios,
  });
  const base = () => valoresDesdeContrato(contrato());

  it('exige describir la otra clase solo con 30 OTROS', () => {
    expect(evaluarReglas({ ...base(), claseContratoId: 30 }, contexto()).otraClase).toContain('30 OTROS');
    expect(evaluarReglas({ ...base(), claseContratoId: 23 }, contexto()).otraClase).toBeUndefined();
  });

  it('el anticipo pactado exige valor y no puede superar el valor inicial', () => {
    const v = { ...base(), valorSinIva: 1000, iva: 190, tipoAnticipoId: 41 };
    expect(evaluarReglas({ ...v, valorAnticipo: null }, contexto()).valorAnticipo).toBe('Escriba el valor del anticipo.');
    expect(evaluarReglas({ ...v, valorAnticipo: 2000 }, contexto()).valorAnticipo).toContain('$1.190');
    expect(evaluarReglas({ ...v, valorAnticipo: 500 }, contexto()).valorAnticipo).toBeUndefined();
    expect(evaluarReglas({ ...v, tipoAnticipoId: 43, valorAnticipo: 0 }, contexto()).valorAnticipo).toBeUndefined();
  });

  it('el número de pagos pactados no baja de los pagos registrados', () => {
    const v = { ...base(), numeroPagos: 2 };
    expect(evaluarReglas(v, contexto()).numeroPagos).toBeUndefined();
    expect(evaluarReglas(v, contexto({ pagosRegistrados: () => 2 })).numeroPagos).toBeUndefined();
    expect(evaluarReglas(v, contexto({ pagosRegistrados: () => 3 })).numeroPagos).toBe(
      'Ya hay 3 pagos registrados: el número de pagos pactados no puede ser menor que 3.',
    );
    expect(evaluarReglas({ ...v, numeroPagos: null }, contexto({ pagosRegistrados: () => 1 })).numeroPagos).toBe(
      'Ya hay 1 pago registrado: el número de pagos pactados no puede ser menor que 1.',
    );
  });

  it('las fechas van en orden y la suscripción dentro de la vigencia', () => {
    const r = evaluarReglas({ ...base(), fechaSuscripcion: '2025-12-31', fechaInicio: '2025-12-01' }, contexto());
    expect(r.fechaSuscripcion).toContain('vigencia 2026');
    expect(r.fechaInicio).toBe('No puede ser anterior a la suscripción (31/12/2025).');
    expect(evaluarReglas({ ...base(), fechaTerminacion: '2026-05-01' }, contexto()).fechaTerminacion).toBe(
      'Registre primero la fecha de inicio.',
    );
    expect(evaluarReglas({ ...base(), fechaActaFinal: '2026-05-01' }, contexto()).fechaActaFinal).toBe(
      'Registre primero la fecha de terminación efectiva.',
    );
    const terminado = { ...base(), fechaSuscripcion: '2026-02-01', fechaInicio: '2026-02-05', fechaTerminacion: '2026-06-30' };
    expect(evaluarReglas({ ...terminado, fechaActaFinal: '2026-06-01' }, contexto()).fechaActaFinal).toBe(
      'No puede ser anterior a la terminación efectiva (30/06/2026).',
    );
  });

  it('la fecha de vencimiento del plazo exige el inicio y no puede ser anterior a él', () => {
    expect(evaluarReglas({ ...base(), fechaTerminacionPactada: '2026-05-01' }, contexto()).fechaTerminacionPactada).toBe(
      'Registre primero la fecha de inicio.',
    );
    const v = { ...base(), fechaSuscripcion: '2026-02-01', fechaInicio: '2026-02-05' };
    expect(evaluarReglas({ ...v, fechaTerminacionPactada: '2026-02-04' }, contexto()).fechaTerminacionPactada).toBe(
      'No puede ser anterior al inicio (05/02/2026).',
    );
    expect(evaluarReglas({ ...v, fechaTerminacionPactada: '2026-06-04' }, contexto()).fechaTerminacionPactada).toBeUndefined();
  });

  it('con suscripción exige el contrato completo y el supervisor', () => {
    const r = evaluarReglas({ ...base(), fechaSuscripcion: '2026-02-01' }, contexto({ rolesFaltantes: () => ['SUPERVISOR'] }));
    expect(r.contratista).toBe('Es obligatorio para registrar la suscripción.');
    expect(r.rubro).toBe('Es obligatorio para registrar la suscripción.');
    expect(r.seguimiento).toContain('al supervisor');
    expect(faltantesSuscripcion(base(), ['SUPERVISOR'], { cdp: false, unspsc: false })).toContain('supervisor');
  });

  it('la suscripción exige un CDP y el inicio un RP', () => {
    const v = { ...base(), fechaSuscripcion: '2026-02-01', fechaInicio: '2026-02-05' };
    const sinDocumentos = evaluarReglas(v, contexto({ faltaCdp: () => true, faltaRp: () => true }));
    expect(sinDocumentos.fechaSuscripcion).toBe('La suscripción exige al menos un CDP: regístrelo en la sección Presupuesto.');
    expect(sinDocumentos.fechaInicio).toBe('El inicio exige al menos un RP: regístrelo en la sección Presupuesto.');
    const conDocumentos = evaluarReglas(v, contexto());
    expect(conDocumentos.fechaSuscripcion).toBeUndefined();
    expect(conDocumentos.fechaInicio).toBeUndefined();
    // Sin fechas no se exigen; en la lista de faltantes va antes del supervisor, como en el backend.
    expect(evaluarReglas(base(), contexto({ faltaCdp: () => true, faltaRp: () => true })).fechaSuscripcion).toBeUndefined();
    expect(faltantesSuscripcion(base(), ['SUPERVISOR'], { cdp: true, unspsc: true }).slice(-3)).toEqual([
      'CDP',
      'código UNSPSC',
      'supervisor',
    ]);
  });

  it('la suscripción exige un código UNSPSC y dice dónde registrar lo que falta', () => {
    const v = { ...base(), fechaSuscripcion: '2026-02-01' };
    expect(evaluarReglas(v, contexto({ faltaUnspsc: () => true })).fechaSuscripcion).toBe(
      'La suscripción exige al menos un código UNSPSC: agréguelo en la sección Datos generales.',
    );
    expect(evaluarReglas(v, contexto({ faltaCdp: () => true, faltaUnspsc: () => true })).fechaSuscripcion).toBe(
      'La suscripción exige al menos un CDP (sección Presupuesto) y un código UNSPSC (sección Datos generales).',
    );
  });

  it('arma la petición con los ids de las opciones y sin la entidad si no hay recursos de convenio', () => {
    const peticion = aPeticion({
      ...base(),
      contratista: { id: 9, texto: 'Ana' },
      rubro: { id: 3, texto: '1052002 - Museo' },
      recursosDeConvenio: false,
      entidadFinanciadora: { id: 5, texto: 'Ministerio' },
      paa: '  ',
      fechaSuscripcion: '',
      fechaTerminacionPactada: '2026-06-04',
    });
    expect(peticion.fechaTerminacionPactada).toBe('2026-06-04');
    expect(aPeticion(base()).fechaTerminacionPactada).toBeNull();
    expect(peticion.contratistaId).toBe(9);
    expect(peticion.presupuesto.rubroId).toBe(3);
    expect(peticion.presupuesto.entidadFinanciadoraId).toBeNull();
    expect(peticion.presupuesto.paa).toBeNull();
    expect(peticion.fechaSuscripcion).toBeNull();
  });

  it('reconoce el campo de los errores del backend', () => {
    expect(campoDeClave('presupuesto.rubroId')).toBe('rubro');
    expect(campoDeClave('objeto')).toBe('objeto');
    expect(campoDeMensaje('La fecha de inicio exige la fecha de suscripción')).toBe('fechaInicio');
    expect(campoDeMensaje('La fecha de vencimiento del plazo exige la fecha de inicio')).toBe('fechaTerminacionPactada');
    expect(
      campoDeMensaje('La fecha de terminación efectiva (01/02/2026) no puede ser anterior a la fecha de inicio (05/02/2026)'),
    ).toBe('fechaTerminacion');
    expect(campoDeMensaje('La fecha de acta final exige la fecha de terminación efectiva')).toBe('fechaActaFinal');
    // Nombres anteriores, por si responde un backend sin actualizar.
    expect(campoDeMensaje('La fecha de terminación pactada exige la fecha de inicio')).toBe('fechaTerminacionPactada');
    expect(campoDeMensaje('La fecha de terminación (01/02/2026) no puede ser anterior a la fecha de inicio (05/02/2026)')).toBe(
      'fechaTerminacion',
    );
    expect(campoDeMensaje("El anticipo 'ANTICIPO' exige su valor")).toBe('valorAnticipo');
    expect(campoDeMensaje('La descripción de otra clase de contrato solo aplica cuando la clase es 30 OTROS')).toBe('otraClase');
    expect(camposFaltantesDeMensaje('Para registrar la suscripción faltan: contratista, plazo, supervisor')).toEqual([
      'contratista',
      'plazoDias',
      'seguimiento',
    ]);
  });

  it('sugiere la terminación pactada con meses comerciales de 30 días, como el backend', () => {
    // Mismos casos que CalculadoraFilaSireciTest del backend.
    expect(terminacionPactadaSugerida('2024-08-14', 120)).toBe('2024-12-13');
    expect(terminacionPactadaSugerida('2026-01-16', 90)).toBe('2026-04-15');
    expect(terminacionPactadaSugerida('2024-04-08', 990)).toBe('2027-01-07');
    expect(terminacionPactadaSugerida('2026-09-14', 99)).toBe('2026-12-22');
    expect(terminacionPactadaSugerida('2026-01-31', 30)).toBe('2026-02-28');
    expect(terminacionPactadaSugerida('2026-03-01', 1)).toBe('2026-03-01');
    expect(terminacionPactadaSugerida(null, 90)).toBeNull();
    expect(terminacionPactadaSugerida('2026-03-01', null)).toBeNull();
    expect(terminacionPactadaSugerida('2026-03-01', 0)).toBeNull();
  });
});
