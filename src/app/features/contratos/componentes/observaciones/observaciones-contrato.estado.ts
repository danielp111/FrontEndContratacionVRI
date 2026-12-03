import { Injectable, computed, inject, signal } from '@angular/core';

import { CONTEO_VACIO, CampoContrato, ConteoObservaciones } from '../../modelos/observacion';
import { ObservacionService } from '../../servicios/observacion.service';

/**
 * Estado de las observaciones del contrato abierto: el conteo por campo (para los botones de cada
 * campo y el índice) y el panel lateral. Se provee en la página del contrato, no en la raíz.
 */
@Injectable()
export class ObservacionesContratoEstado {
  private readonly servicio = inject(ObservacionService);

  readonly contratoId = signal<number | null>(null);
  readonly conteo = signal<ConteoObservaciones>(CONTEO_VACIO);
  readonly campos = signal<CampoContrato[]>([]);
  /**
   * El usuario agrega y resuelve observaciones (ADMIN). Falso para el abogado: las lee para corregir
   * el campo, y el backend le responde 403 si intenta agregarlas o resolverlas.
   */
  readonly gestiona = signal(true);
  /** Falso si el contrato está anulado: sus observaciones se leen y se resuelven, pero no se agregan. */
  readonly contratoAdmiteNuevas = signal(true);
  /** Se puede agregar una observación: quien gestiona, en un contrato no anulado. */
  readonly admiteNuevas = computed(() => this.gestiona() && this.contratoAdmiteNuevas());
  /** Campo que se abrió en el panel (null = todos), o panel cerrado. */
  readonly panel = signal<{ abierto: boolean; campo: string | null }>({ abierto: false, campo: null });

  readonly etiquetas = computed<Record<string, string>>(() =>
    Object.fromEntries(this.campos().map((c) => [c.codigo, c.etiqueta])),
  );

  iniciar(
    contratoId: number,
    conteo: ConteoObservaciones,
    campos: CampoContrato[],
    admiteNuevas: boolean,
    gestiona = true,
  ): void {
    this.contratoId.set(contratoId);
    this.conteo.set(conteo);
    this.campos.set(campos);
    this.contratoAdmiteNuevas.set(admiteNuevas);
    this.gestiona.set(gestiona);
  }

  etiqueta(campo: string): string {
    return this.etiquetas()[campo] ?? campo;
  }

  /** Pendientes de un grupo de campos (una sección del formulario). */
  pendientes(campos: readonly string[]): number {
    const porCampo = this.conteo().porCampo;
    return campos.reduce((suma, campo) => suma + (porCampo[campo]?.pendientes ?? 0), 0);
  }

  abrir(campo: string | null): void {
    this.panel.set({ abierto: true, campo });
  }

  cerrar(): void {
    this.panel.update((p) => ({ ...p, abierto: false }));
  }

  /** Tras agregar o resolver, el conteo del servidor es la fuente de verdad. */
  recargarConteo(): void {
    const id = this.contratoId();
    if (id === null) {
      return;
    }
    this.servicio.conteo(id).subscribe({ next: (conteo) => this.conteo.set(conteo), error: () => undefined });
  }
}
