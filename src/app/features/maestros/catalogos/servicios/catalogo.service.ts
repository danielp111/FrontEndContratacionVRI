import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { environment } from '@env/environment';

import {
  Catalogo,
  CatalogoActualizarPeticion,
  CatalogoCrearPeticion,
  CatalogoItem,
  ItemActualizarPeticion,
  ItemCrearPeticion,
} from '../modelos/catalogo';

/**
 * Llamadas a `/api/catalogos` y a sus ítems (`/api/catalogos/{codigo}/items`). Las listas son
 * cortas y llegan completas: la búsqueda y el filtro se hacen en el navegador.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/catalogos`;

  /** Todos los catálogos, ordenados por nombre. */
  listar(): Observable<Catalogo[]> {
    return this.http.get<Catalogo[]>(this.url);
  }

  consultar(codigo: string): Observable<Catalogo> {
    return this.http.get<Catalogo>(`${this.url}/${encodeURIComponent(codigo)}`);
  }

  crear(peticion: CatalogoCrearPeticion): Observable<Catalogo> {
    return this.http.post<Catalogo>(this.url, peticion);
  }

  actualizar(codigo: string, peticion: CatalogoActualizarPeticion): Observable<Catalogo> {
    return this.http.put<Catalogo>(`${this.url}/${encodeURIComponent(codigo)}`, peticion);
  }

  /** Un catálogo inactivo deja vacíos sus selectores. */
  cambiarEstado(codigo: string, activo: boolean): Observable<Catalogo> {
    return this.http.patch<Catalogo>(`${this.url}/${encodeURIComponent(codigo)}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }

  /** Todos los ítems del catálogo (activos e inactivos), por orden y luego por nombre. */
  listarItems(codigo: string): Observable<CatalogoItem[]> {
    return this.http.get<CatalogoItem[]>(this.urlItems(codigo));
  }

  consultarItem(codigo: string, id: number): Observable<CatalogoItem> {
    return this.http.get<CatalogoItem>(`${this.urlItems(codigo)}/${id}`);
  }

  crearItem(codigo: string, peticion: ItemCrearPeticion): Observable<CatalogoItem> {
    return this.http.post<CatalogoItem>(this.urlItems(codigo), peticion);
  }

  actualizarItem(codigo: string, id: number, peticion: ItemActualizarPeticion): Observable<CatalogoItem> {
    return this.http.put<CatalogoItem>(`${this.urlItems(codigo)}/${id}`, peticion);
  }

  /** Un ítem inactivo no se ofrece en formularios nuevos; los registros que lo tienen lo conservan. */
  cambiarEstadoItem(codigo: string, id: number, activo: boolean): Observable<CatalogoItem> {
    return this.http.patch<CatalogoItem>(`${this.urlItems(codigo)}/${id}/estado`, null, {
      params: new HttpParams().set('activo', activo),
    });
  }

  private urlItems(codigo: string): string {
    return `${this.url}/${encodeURIComponent(codigo)}/items`;
  }
}
