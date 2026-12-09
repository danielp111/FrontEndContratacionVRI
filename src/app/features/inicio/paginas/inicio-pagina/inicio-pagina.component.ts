import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import {
  ETIQUETAS_ESTADO,
  EstadoContrato,
  claseEstado,
} from '@features/contratos/modelos/contrato';
import { PendientesPorTipo } from '@features/contratos/modelos/observacion';
import { ObservacionService } from '@features/contratos/servicios/observacion.service';
import { formatearNumero } from '@shared/utilidades/formato';

/** Qué significa cada estado y qué lo hace avanzar (ver "Ciclo de vida del contrato" en CLAUDE.md). */
export interface DescripcionEstado {
  estado: EstadoContrato;
  descripcion: string;
  /** Qué lo lleva al siguiente estado, o qué implica. */
  paso: string;
  icono: string;
}

export const DESCRIPCION_ESTADOS: readonly DescripcionEstado[] = [
  {
    estado: 'EN_TRAMITE',
    icono: 'edit_note',
    descripcion:
      'Ya tiene número. El abogado llena los datos precontractuales y puede guardarlo incompleto. Para registrar la suscripción necesita los datos completos, un CDP y un código UNSPSC.',
    paso: 'Pasa a suscrito al registrar la fecha de suscripción, que exige el contrato completo, un CDP y un código UNSPSC.',
  },
  {
    estado: 'SUSCRITO',
    icono: 'draw',
    descripcion:
      'Tiene fecha de suscripción y entra al reporte SIRECI de cada trimestre mientras esté vivo. Pasa a ejecución el día de su fecha de inicio, que exige un RP.',
    paso: 'Pasa a en ejecución al registrar la fecha del acta de inicio, que exige al menos un RP.',
  },
  {
    estado: 'EN_EJECUCION',
    icono: 'play_circle',
    descripcion:
      'Llegó su fecha de inicio. Se registran pagos, adiciones (otrosíes), pólizas, supervisión y suspensiones hasta la fecha de terminación.',
    paso: 'Pasa a terminado al registrar la fecha de terminación.',
  },
  {
    estado: 'SUSPENDIDO',
    icono: 'pause_circle',
    descripcion:
      'Una suspensión cubre la fecha de hoy. Sus datos no se editan: solo admite otrosíes, cambios en sus suspensiones y observaciones. Vuelve a ejecución cuando termina la suspensión.',
    paso: 'Vuelve a en ejecución, solo, al día siguiente del fin de la suspensión.',
  },
  {
    estado: 'TERMINADO',
    icono: 'event_available',
    descripcion:
      'Llegó su fecha de terminación y ya no admite suspensiones. Falta el acta final o liquidación, que registra el administrador.',
    paso: 'Pasa a liquidado cuando el administrador registra el acta final, con todos los pagos pactados.',
  },
  {
    estado: 'LIQUIDADO',
    icono: 'task_alt',
    descripcion: 'Llegó la fecha del acta final o liquidación: el ciclo del contrato está cerrado.',
    paso: 'Se reporta al SIRECI por última vez en el mes de la liquidación.',
  },
  {
    estado: 'ANULADO',
    icono: 'block',
    descripcion:
      'Número asignado que no se usó. Solo se anula un contrato en trámite, con un motivo; queda de solo lectura y su número no se vuelve a usar.',
    paso: 'Es irreversible: queda de solo lectura y el número no se vuelve a usar.',
  },
];

/**
 * Inicio. El administrador ve el propósito del sistema, los estados del contrato y las observaciones
 * pendientes por tipo de contrato; los demás roles, por ahora, el texto de bienvenida.
 */
@Component({
  selector: 'app-inicio-pagina',
  imports: [RouterLink],
  templateUrl: './inicio-pagina.component.html',
  styleUrl: './inicio-pagina.component.scss',
})
export class InicioPaginaComponent {
  private readonly observaciones = inject(ObservacionService);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly estados = DESCRIPCION_ESTADOS;
  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;
  protected readonly formatearNumero = formatearNumero;

  protected readonly pendientes = signal<PendientesPorTipo[]>([]);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);

  protected readonly totalPendientes = computed(() =>
    this.pendientes().reduce((suma, p) => suma + p.pendientes, 0),
  );

  constructor() {
    // Solo el administrador consulta las pendientes (la sesión puede llegar después de crear la página).
    effect(() => {
      if (this.esAdmin()) {
        untracked(() => this.cargar());
      }
    });
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.observaciones.pendientesPorTipo().subscribe({
      next: (pendientes) => {
        this.pendientes.set(pendientes);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }
}
