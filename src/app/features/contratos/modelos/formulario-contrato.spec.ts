import { contrato } from '../datos-prueba';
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

  it('las fechas van en orden y la suscripción dentro de la vigencia', () => {
    const r = evaluarReglas({ ...base(), fechaSuscripcion: '2025-12-31', fechaInicio: '2025-12-01' }, contexto());
    expect(r.fechaSuscripcion).toContain('vigencia 2026');
    expect(r.fechaInicio).toBe('No puede ser anterior a la suscripción (31/12/2025).');
    expect(evaluarReglas({ ...base(), fechaTerminacion: '2026-05-01' }, contexto()).fechaTerminacion).toBe(
      'Registre primero la fecha de inicio.',
    );
  });

  it('con suscripción exige el contrato completo y el supervisor', () => {
    const r = evaluarReglas({ ...base(), fechaSuscripcion: '2026-02-01' }, contexto({ rolesFaltantes: () => ['SUPERVISOR'] }));
    expect(r.contratista).toBe('Es obligatorio para registrar la suscripción.');
    expect(r.rubro).toBe('Es obligatorio para registrar la suscripción.');
    expect(r.seguimiento).toContain('al supervisor');
    expect(faltantesSuscripcion(base(), ['SUPERVISOR'])).toContain('supervisor');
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
    });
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
    expect(campoDeMensaje("El anticipo 'ANTICIPO' exige su valor")).toBe('valorAnticipo');
    expect(campoDeMensaje('La descripción de otra clase de contrato solo aplica cuando la clase es 30 OTROS')).toBe('otraClase');
    expect(camposFaltantesDeMensaje('Para registrar la suscripción faltan: contratista, plazo, supervisor')).toEqual([
      'contratista',
      'plazoDias',
      'seguimiento',
    ]);
  });
});
