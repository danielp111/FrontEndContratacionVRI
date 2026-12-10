import { Component, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import {
  ContratoFila,
  ETIQUETAS_ESTADO,
  EstadoContrato,
  claseEstado,
} from '@features/contratos/modelos/contrato';
import { PendientesPorTipo } from '@features/contratos/modelos/observacion';
import { ObservacionService } from '@features/contratos/servicios/observacion.service';
import { formatearNumero } from '@shared/utilidades/formato';

import { ModalContratosPendientesComponent } from '../../componentes/modal-contratos-pendientes/modal-contratos-pendientes.component';
import {
  ConsultaPendientes,
  TablaContratosPendientesComponent,
} from '../../componentes/tabla-contratos-pendientes/tabla-contratos-pendientes.component';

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
      'Ya tiene número. El abogado llena los datos precontractuales y puede guardarlo incompleto.',
    paso: 'Pasa a suscrito el día de la fecha de suscripción. Registrarla exige el contrato completo, un CDP y un código UNSPSC.',
  },
  {
    estado: 'SUSCRITO',
    icono: 'draw',
    descripcion:
      'Llegó su fecha de suscripción. Desde aquí entra al reporte SIRECI de cada trimestre mientras esté vivo.',
    paso: 'Pasa a en ejecución el día de la fecha del acta de inicio. Registrarla exige al menos un RP.',
  },
  {
    estado: 'EN_EJECUCION',
    icono: 'play_circle',
    descripcion:
      'Llegó su fecha de inicio. Se registran pagos, adiciones (otrosíes), pólizas, supervisión y suspensiones.',
    paso: 'Pasa a terminado el día de la fecha de terminación efectiva: registrarla antes no lo termina.',
  },
  {
    estado: 'SUSPENDIDO',
    icono: 'pause_circle',
    descripcion:
      'Una suspensión cubre la fecha de hoy. Sus datos no se editan: solo admite otrosíes, cambios en sus suspensiones y observaciones.',
    paso: 'Vuelve a en ejecución, solo, al día siguiente del fin de la suspensión.',
  },
  {
    estado: 'TERMINADO',
    icono: 'event_available',
    descripcion:
      'Llegó su fecha de terminación efectiva y ya no admite suspensiones. Falta el acta final o liquidación.',
    paso: 'Pasa a liquidado el día de la fecha del acta final, que registra el administrador con todos los pagos pactados.',
  },
  {
    estado: 'LIQUIDADO',
    icono: 'task_alt',
    descripcion: 'Llegó la fecha del acta final o liquidación: el ciclo del contrato está cerrado.',
    paso: 'Se reporta al SIRECI por última vez en el trimestre de la liquidación.',
  },
  {
    estado: 'ANULADO',
    icono: 'block',
    descripcion:
      'Número asignado que no se usó. Solo se anula un contrato en trámite, con un motivo.',
    paso: 'Es irreversible: queda de solo lectura y el número no se vuelve a usar.',
  },
];

/**
 * Inicio. Todos los roles ven el propósito del sistema y los estados del contrato. El administrador
 * ve además las observaciones pendientes por tipo de contrato y, con «Ver contratos», cuáles las
 * tienen; el abogado, cuáles de sus contratos tienen observaciones pendientes y cuántas.
 */
@Component({
  selector: 'app-inicio-pagina',
  imports: [ModalContratosPendientesComponent, RouterLink, TablaContratosPendientesComponent],
  templateUrl: './inicio-pagina.component.html',
  styleUrl: './inicio-pagina.component.scss',
})
export class InicioPaginaComponent {
  private readonly observaciones = inject(ObservacionService);
  private readonly router = inject(Router);
  private readonly usuario = inject(UsuarioActualService);
  protected readonly esAdmin = this.usuario.esAdmin;
  protected readonly esAbogado = computed(() => this.usuario.usuario()?.rol === 'ABOGADO');
  /** Sin tipo: todos los contratos del abogado con observaciones pendientes. */
  protected readonly consultaAbogado: ConsultaPendientes = {};

  protected readonly estados = DESCRIPCION_ESTADOS;
  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;
  protected readonly formatearNumero = formatearNumero;

  protected readonly pendientes = signal<PendientesPorTipo[]>([]);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);

  /** Modal con los contratos de una tarjeta; solo existe para el administrador. */
  protected readonly modalPendientes = viewChild(ModalContratosPendientesComponent);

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

  /** "Ver los 4 contratos de Prestación de servicios con observaciones pendientes". */
  protected textoVerContratos(p: PendientesPorTipo): string {
    const contratos = p.contratos === 1 ? 'el contrato' : `los ${formatearNumero(p.contratos)} contratos`;
    return `Ver ${contratos} de ${p.tipoContratoNombre} con observaciones pendientes`;
  }

  protected irAlExpediente(contrato: ContratoFila): void {
    void this.router.navigate(['/contratos', contrato.id]);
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
