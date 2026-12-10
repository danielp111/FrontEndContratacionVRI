import { Component, DestroyRef, ElementRef, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Modal } from 'bootstrap';

import { ContratoFila } from '@features/contratos/modelos/contrato';
import { PendientesPorTipo } from '@features/contratos/modelos/observacion';
import { formatearNumero } from '@shared/utilidades/formato';

import {
  ConsultaPendientes,
  TablaContratosPendientesComponent,
} from '../tabla-contratos-pendientes/tabla-contratos-pendientes.component';

/**
 * Modal de solo lectura con los contratos de un tipo que tienen observaciones pendientes, con su
 * cantidad. Lo abre «Ver contratos» en las tarjetas de «Observaciones por resolver» del inicio.
 * Excepción a la guía de diseño (modales solo para acciones irreversibles): es una consulta corta sin
 * salir del inicio.
 */
@Component({
  selector: 'app-modal-contratos-pendientes',
  imports: [TablaContratosPendientesComponent],
  templateUrl: './modal-contratos-pendientes.component.html',
  styleUrl: './modal-contratos-pendientes.component.scss',
})
export class ModalContratosPendientesComponent {
  private readonly router = inject(Router);

  /** La tarjeta que abrió el modal. */
  protected readonly tipo = signal<PendientesPorTipo | null>(null);
  /** Objeto nuevo en cada apertura: la tabla vuelve a consultar desde la primera página. */
  protected readonly consulta = signal<ConsultaPendientes | null>(null);

  private readonly elementoModal = viewChild.required<ElementRef<HTMLElement>>('modal');
  private readonly tabla = viewChild(TablaContratosPendientesComponent);
  private modal?: Modal;
  /** Evento que cierra la animación en curso del modal (abriendo o cerrando), o null si está quieto. */
  private finAnimacion: 'shown.bs.modal' | 'hidden.bs.modal' | null = null;
  /** Botón que abrió el modal: recupera el foco al cerrarlo. */
  private origen: HTMLElement | null = null;
  /** Ruta a la que ir cuando termine de cerrarse (el enlace a un expediente). */
  private destino: unknown[] | null = null;

  constructor() {
    // Bootstrap falla si el modal se descarta a mitad de una animación: en ese caso, al terminarla.
    inject(DestroyRef).onDestroy(() => {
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
    this.consulta.set({ tipoContratoId: tipo.tipoContratoId });
    this.instancia().show();
  }

  /** Abre el expediente después de cerrar el modal (si no, queda el fondo oscuro). */
  protected irAlExpediente(contrato: ContratoFila): void {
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
        this.tabla()?.cancelar();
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
