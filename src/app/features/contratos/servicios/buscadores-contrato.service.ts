import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { RubroService } from '@features/maestros/rubros/servicios/rubro.service';
import { ProyectoService } from '@features/proyectos/servicios/proyecto.service';
import { Naturaleza, TerceroResumen, documentoConDv, separarBusqueda } from '@features/terceros/modelos/tercero';
import { TerceroService } from '@features/terceros/servicios/tercero.service';
import { OpcionBusqueda, RESULTADOS_BUSQUEDA } from '@shared/componentes/selector-busqueda/selector-busqueda.component';

export type Buscador = (texto: string) => Observable<OpcionBusqueda[]>;

/** Opción de un tercero: nombre y, debajo, tipo y número de documento (con DV si es NIT). */
export function opcionTercero(t: TerceroResumen): OpcionBusqueda {
  return {
    id: t.id,
    texto: t.nombreCompleto,
    detalle: `${t.tipoIdentificacionEtiqueta} ${documentoConDv(t.numeroDocumento, t.dv)}`,
  };
}

/**
 * Funciones de búsqueda de los selectores del contrato. Solo ofrecen registros activos; el backend
 * vuelve a validar cada relación al guardar.
 */
@Injectable({ providedIn: 'root' })
export class BuscadoresContratoService {
  private readonly terceros = inject(TerceroService);
  private readonly rubros = inject(RubroService);
  private readonly proyectos = inject(ProyectoService);

  /** Contratista o interventor: persona natural o jurídica. */
  readonly terceroCualquiera: Buscador = (texto) => this.buscarTerceros(texto);

  /** Supervisor: solo persona natural. */
  readonly personaNatural: Buscador = (texto) => this.buscarTerceros(texto, 'NATURAL');

  /** Entidad de donde provienen los recursos: persona jurídica con NIT (tiene DV). */
  readonly entidadConNit: Buscador = (texto) =>
    this.terceros
      .buscar({ ...separarBusqueda(texto), naturaleza: 'JURIDICA', activo: true, pagina: 0, tamanio: 20 })
      .pipe(map((pagina) => pagina.contenido.filter((t) => t.dv !== null).map(opcionTercero)));

  /** Rubro: inicio del código o parte del nombre. `extra` lleva el nombre (dependencia de afectación). */
  readonly rubro: Buscador = (texto) =>
    this.rubros
      .buscar({ texto, activo: true, pagina: 0, tamanio: RESULTADOS_BUSQUEDA })
      .pipe(map((pagina) => pagina.contenido.map((r) => ({ id: r.id, texto: r.etiqueta, extra: r.nombre }))));

  /** Proyecto activo: código o parte del nombre. */
  readonly proyecto: Buscador = (texto) =>
    this.proyectos
      .listarActivos(texto)
      .pipe(
        map((lista) => lista.map((p) => ({ id: p.idProyecto, texto: p.etiqueta, detalle: `Director: ${p.directorNombre}` }))),
      );

  private buscarTerceros(texto: string, naturaleza?: Naturaleza): Observable<OpcionBusqueda[]> {
    return this.terceros
      .buscar({ ...separarBusqueda(texto), naturaleza, activo: true, pagina: 0, tamanio: RESULTADOS_BUSQUEDA })
      .pipe(map((pagina) => pagina.contenido.map(opcionTercero)));
  }
}
