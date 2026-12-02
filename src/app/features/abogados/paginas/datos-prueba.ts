import { Abogado } from '../modelos/abogado';

/** Abogado de prueba, activo, de planta y con cédula. */
export function abogado(id: number, nombres: string, apellidos: string, cambios: Partial<Abogado> = {}): Abogado {
  return {
    id,
    usuarioId: 100 + id,
    usuarioCorreo: `${nombres.toLowerCase()}@unicauca.edu.co`,
    tipoIdentificacionId: 1,
    tipoIdentificacionEtiqueta: '3 CÉDULA DE CIUDADANÍA',
    numeroDocumento: String(10610000 + id),
    nombres,
    apellidos,
    correoInstitucional: null,
    telefono: null,
    tarjetaProfesional: null,
    cargo: null,
    tipoVinculacion: 'PLANTA',
    dependenciaId: null,
    dependenciaNombre: null,
    fechaIngreso: null,
    activo: true,
    creadoEn: null,
    actualizadoEn: null,
    ...cambios,
  };
}
