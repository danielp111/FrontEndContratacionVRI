import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { environment } from '@env/environment';

import {
  FiltroProyectos,
  Proyecto,
  ProyectoActualizarPeticion,
  ProyectoCrearPeticion,
  ProyectoOpcion,
} from '../modelos/proyecto';

/** Llamadas a `/api/proyectos`. Crear: ADMIN y ABOGADO; editar y cambiar el estado: solo ADMIN. */
@Injectable({ providedIn: 'root' })
export class ProyectoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/proyectos`;

  /** Búsqueda paginada en el servidor, ordenada por código. */
  buscar(filtro: FiltroProyectos): Observable<PaginaRespuesta<Proyecto>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanio', filtro.tamanio);
    for (const clave of ['id', 'nombre', 'director'] as const) {
      const valor = filtro[clave]?.trim();
      if (valor) {
        params = params.set(clave, valor);
      }
    }
    if (filtro.activo !== undefined) {
      params = params.set('activo', filtro.activo);
    }
    return this.http.get<PaginaRespuesta<Proyecto>>(this.url, { params });
  }

  /** Proyectos activos para los selectores del contrato (código o parte del nombre). */
  listarActivos(texto: string): Observable<ProyectoOpcion[]> {
    const limpio = texto.trim();
    const params = limpio ? new HttpParams().set('texto', limpio) : undefined;
    return this.http.get<ProyectoOpcion[]>(`${this.url}/activos`, { params });
  }

  consultar(idProyecto: number): Observable<Proyecto> {
    return this.http.get<Proyecto>(`${this.url}/${idProyecto}`);
  }

  /** 409 si el código ya existe: nunca sobrescribe un proyecto. */
  crear(peticion: ProyectoCrearPeticion): Observable<Proyecto> {
    return this.http.post<Proyecto>(this.url, peticion);
  }

  actualizar(idProyecto: number, peticion: ProyectoActualizarPeticion): Observable<Proyecto> {
    return this.http.put<Proyecto>(`${this.url}/${idProyecto}`, peticion);
  }

  /** Un proyecto inactivo no se ofrece en contratos nuevos; los existentes lo conservan. */
  cambiarEstado(idProyecto: number, activo: boolean): Observable<Proyecto> {
    return this.http.patch<Proyecto>(`${this.url}/${idProyecto}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }
}
