import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { LocationStrategy } from '@angular/common';
import { Router } from '@angular/router';
import { Modal } from 'bootstrap';
import { Subscription } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { NumeroContratoComponent } from '@features/contratos/componentes/numero-contrato/numero-contrato.component';
import { ContratoFila, ETIQUETAS_ESTADO, claseEstado } from '@features/contratos/modelos/contrato';
import { PendientesPorTipo } from '@features/contratos/modelos/observacion';
import { ContratoService } from '@features/contratos/servicios/contrato.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { formatearNumero } from '@shared/utilidades/formato';

/** Filas por página al abrir el modal. */
export const TAMANIO_PENDIENTES = 10;

/**
 * Modal de solo lectura con los contratos de un tipo que tienen observaciones pendientes, con su
 * cantidad (`GET /api/contratos?tipoContratoId=&conObservaciones=true`). Lo abre «Ver contratos» en
 * las tarjetas de «Observaciones por resolver» del inicio. Excepción a la guía de diseño (modales
 * solo para acciones irreversibles): es una consulta corta sin salir del inicio.
 */
@Component({
  selector: 'app-modal-contratos-pendientes',
  imports: [NumeroContratoComponent, PaginadorComponent],
  templateUrl: './modal-contratos-pendientes.component.html',
  styleUrl: './modal-contratos-pendientes.component.scss',
})
export class ModalContratosPendientesComponent {
  private readonly contratos = inject(ContratoService);
  private readonly router = inject(Router);
  private readonly ubicacion = inject(LocationStrategy);

  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;
  protected readonly formatearNumero = formatearNumero;

  /** La tarjeta que abrió el modal. */
  protected readonly tipo = signal<PendientesPorTipo | null>(null);
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(TAMANIO_PENDIENTES);
  protected readonly resultado = signal<PaginaRespuesta<ContratoFila> | null>(null);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);

  private readonly elementoModal = viewChild.required<ElementRef<HTMLElement>>('modal');
  private modal?: Modal;
  /** Evento que cierra la animación en curso del modal (abriendo o cerrando), o null si está quieto. */
  private finAnimacion: 'shown.bs.modal' | 'hidden.bs.modal' | null = null;
  /** Botón que abrió el modal: recupera el foco al cerrarlo. */
  private origen: HTMLElement | null = null;
  /** Ruta a la que ir cuando termine de cerrarse (el enlace a un expediente). */
  private destino: unknown[] | null = null;
  private peticion?: Subscription;

  constructor() {
    // Bootstrap falla si el modal se descarta a mitad de una animación: en ese caso, al terminarla.
    inject(DestroyRef).onDestroy(() => {
      this.peticion?.unsubscribe();
      const elemento = this.elementoModal().nativeElement;
      if (this.modal && this.finAnimacion) {
        elemento.addEventListener(this.finAnimacion, () => this.modal?.dispose(), { once: true });
      } else {
        this.modal?.dispose();
      }
    });
  }

  /** Muestra los contratos del tipo de la tarjeta, desde la primera página. */
  abrir(tipo: PendientesPorTipo): void {
    this.origen = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.tipo.set(tipo);
    this.pagina.set(0);
    this.tamanio.set(TAMANIO_PENDIENTES);
    this.resultado.set(null);
    this.cargar();
    this.instancia().show();
  }

  protected cargar(): void {
    const tipo = this.tipo();
    if (!tipo) {
      return;
    }
    this.peticion?.unsubscribe();
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.peticion = this.contratos
      .buscar({
        tipoContratoId: tipo.tipoContratoId,
        conObservaciones: true,
        pagina: this.pagina(),
        tamanio: this.tamanio(),
      })
      .subscribe({
        next: (pagina) => {
          this.resultado.set(pagina);
          this.cargando.set(false);
        },
        error: (error: unknown) => {
          this.errorCarga.set(aErrorRespuesta(error));
          this.cargando.set(false);
        },
      });
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
    this.cargar();
  }

  /**
   * Enlace al expediente. Es un `href` normal y no `routerLink`, que navegaría en el mismo clic: así
   * el modal alcanza a cerrarse y sirve igual para abrirlo en otra pestaña.
   */
  protected hrefExpediente(contrato: ContratoFila): string {
    return this.ubicacion.prepareExternalUrl(
      this.router.serializeUrl(this.router.createUrlTree(['/contratos', contrato.id])),
    );
  }

  /**
   * Abre el expediente después de cerrar el modal (si no, queda el fondo oscuro). Con Ctrl, Shift o
   * el botón central el navegador abre el enlace en otra pestaña y el modal sigue abierto.
   */
  protected irAlExpediente(evento: MouseEvent, contrato: ContratoFila): void {
    if (
      evento.button !== 0 ||
      evento.ctrlKey ||
      evento.metaKey ||
      evento.shiftKey ||
      evento.altKey
    ) {
      return;
    }
    evento.preventDefault();
    this.destino = ['/contratos', contrato.id];
    this.origen = null;
    this.modal?.hide();
  }

  protected textoPendientes(cantidad: number): string {
    return `${formatearNumero(cantidad)} ${cantidad === 1 ? 'observación pendiente' : 'observaciones pendientes'}`;
  }

  protected textoContratos(cantidad: number): string {
    return `${formatearNumero(cantidad)} ${cantidad === 1 ? 'contrato' : 'contratos'}`;
  }

  private instancia(): Modal {
    if (!this.modal) {
      const elemento = this.elementoModal().nativeElement;
      this.modal = new Modal(elemento);
      elemento.addEventListener('show.bs.modal', () => (this.finAnimacion = 'shown.bs.modal'));
      elemento.addEventListener('hide.bs.modal', () => (this.finAnimacion = 'hidden.bs.modal'));
      elemento.addEventListener('shown.bs.modal', () => (this.finAnimacion = null));
      elemento.addEventListener('hidden.bs.modal', () => {
        this.finAnimacion = null;
        this.peticion?.unsubscribe();
        if (this.destino) {
          const destino = this.destino;
          this.destino = null;
          void this.router.navigate(destino);
        } else {
          this.origen?.focus();
        }
        this.origen = null;
      });
    }
    return this.modal;
  }
}
