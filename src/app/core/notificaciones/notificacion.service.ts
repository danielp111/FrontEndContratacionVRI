import { Injectable, signal } from '@angular/core';

export type TipoNotificacion = 'exito' | 'info' | 'error' | 'seguridad' | 'advertencia';

export interface Notificacion {
  id: number;
  tipo: TipoNotificacion;
  titulo: string;
  texto: string | null;
}

/** Tiempo que dura visible una notificación (docs/DISENO.md). */
export const DURACION_NOTIFICACION_MS = 5000;

/**
 * Único punto para mostrar notificaciones: arriba a la derecha, 5 s, con X y una sola a la vez
 * (una nueva reemplaza a la anterior). Las pinta `NotificacionesComponent`.
 */
@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private readonly notificacionActual = signal<Notificacion | null>(null);
  readonly actual = this.notificacionActual.asReadonly();

  private siguienteId = 1;
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  exito(titulo: string, texto?: string): void {
    this.mostrar('exito', titulo, texto);
  }

  info(titulo: string, texto?: string): void {
    this.mostrar('info', titulo, texto);
  }

  error(titulo: string, texto?: string): void {
    this.mostrar('error', titulo, texto);
  }

  seguridad(titulo: string, texto?: string): void {
    this.mostrar('seguridad', titulo, texto);
  }

  advertencia(titulo: string, texto?: string): void {
    this.mostrar('advertencia', titulo, texto);
  }

  cerrar(): void {
    this.detenerTemporizador();
    this.notificacionActual.set(null);
  }

  /** Detiene el cierre automático mientras el usuario la lee (puntero o foco encima). */
  pausar(): void {
    this.detenerTemporizador();
  }

  reanudar(): void {
    if (this.notificacionActual()) {
      this.iniciarTemporizador();
    }
  }

  private mostrar(tipo: TipoNotificacion, titulo: string, texto?: string): void {
    this.notificacionActual.set({ id: this.siguienteId++, tipo, titulo, texto: texto ?? null });
    this.iniciarTemporizador();
  }

  private iniciarTemporizador(): void {
    this.detenerTemporizador();
    this.temporizador = setTimeout(() => this.cerrar(), DURACION_NOTIFICACION_MS);
  }

  private detenerTemporizador(): void {
    if (this.temporizador !== null) {
      clearTimeout(this.temporizador);
      this.temporizador = null;
    }
  }
}
