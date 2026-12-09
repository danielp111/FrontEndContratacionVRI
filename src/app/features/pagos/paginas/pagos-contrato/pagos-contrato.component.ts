import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Modal } from 'bootstrap';
import { forkJoin } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ContratoSuspendidoService } from '@core/eventos/contrato-suspendido.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { AvisoSuspensionComponent } from '@features/contratos/componentes/aviso-suspension/aviso-suspension.component';
import { Contrato, ETIQUETAS_ESTADO, claseEstado } from '@features/contratos/modelos/contrato';
import { ContratoService } from '@features/contratos/servicios/contrato.service';
import { formatearFecha, formatearPesos, formatearPorcentaje } from '@shared/utilidades/formato';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';
import { pesosEnteros } from '@shared/utilidades/validadores';

import { FilaPago, Pago, VALOR_PAGO_MAXIMO, filasConAcumulado } from '../../modelos/pago';
import { PagoService } from '../../servicios/pago.service';

/** Fecha local de hoy en AAAA-MM-DD. */
function hoyIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Pagos de un contrato: resumen financiero y tabla con acumulado y saldo. El ADMIN además registra un
 * pago y corrige o borra el último; el abogado solo consulta (el backend responde 403 si escribe).
 * No se registran más pagos de los pactados (ni ninguno sin número de pagos pactados) y un contrato
 * liquidado no admite cambios en sus pagos. El backend vuelve a validar todo: es la fuente de verdad.
 */
@Component({
  selector: 'app-pagos-contrato',
  imports: [AvisoSuspensionComponent, OcupaFilaDirective, ReactiveFormsModule, RouterLink],
  templateUrl: './pagos-contrato.component.html',
  styleUrl: './pagos-contrato.component.scss',
})
export class PagosContratoComponent implements OnInit {
  /** Id del contrato, de la ruta. */
  readonly contratoId = input.required<string>();

  private readonly contratos = inject(ContratoService);
  private readonly servicio = inject(PagoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  /** Solo el ADMIN registra, corrige y borra pagos. */
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;
  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearPesos = formatearPesos;
  protected readonly formatearPorcentaje = formatearPorcentaje;

  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly contrato = signal<Contrato | null>(null);
  protected readonly pagos = signal<Pago[]>([]);
  /** null: registrando uno nuevo; el pago que se corrige. */
  protected readonly editando = signal<Pago | null>(null);
  protected readonly guardando = signal(false);
  protected readonly intento = signal(false);
  protected readonly errorGeneral = signal<string | null>(null);
  protected readonly borrando = signal(false);
  protected readonly errorBorrar = signal<string | null>(null);

  protected readonly formulario = new FormGroup({
    valor: new FormControl<number | null>(null, [
      Validators.required,
      Validators.min(0.01),
      Validators.max(VALOR_PAGO_MAXIMO),
      pesosEnteros,
    ]),
    fecha: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });

  private readonly modalBorrar = viewChild<ElementRef<HTMLElement>>('modalBorrar');
  private modal?: Modal;
  private modalCerrando = false;

  protected readonly resumen = computed(() => this.contrato()?.resumen ?? null);
  protected readonly filas = computed<FilaPago[]>(() =>
    filasConAcumulado(this.pagos(), this.resumen()?.valorFinal ?? null, this.resumen()?.valorAnticipo ?? null),
  );
  protected readonly ultimo = computed(() => this.filas().at(-1) ?? null);
  protected readonly siguienteNumero = computed(() => (this.ultimo()?.numero ?? 0) + 1);
  protected readonly anulado = computed(() => this.contrato()?.estado === 'ANULADO');
  /** Con el contrato suspendido no se registran, corrigen ni borran pagos (el backend responde 409). */
  protected readonly suspendido = computed(() => this.contrato()?.estado === 'SUSPENDIDO');
  /** Liquidado (el acta final ya llegó): sus pagos solo se consultan (el backend responde 400). */
  protected readonly liquidado = computed(() => this.contrato()?.estado === 'LIQUIDADO');
  /** Los pagos exigen fecha de inicio. */
  protected readonly admitePagos = computed(
    () => !!this.contrato()?.fechaInicio && !this.anulado() && !this.suspendido() && !this.liquidado(),
  );
  /** El usuario puede registrar, corregir y borrar pagos en este contrato. */
  protected readonly registra = computed(() => this.admitePagos() && this.esAdmin());
  /**
   * Último día de la ejecución: la fecha de terminación o, si no hay, la terminación estimada
   * (inicio + plazo total con adiciones en tiempo − 1). No se pagan fechas posteriores.
   */
  protected readonly finEjecucion = computed(
    () => this.contrato()?.fechaTerminacion ?? this.resumen()?.fechaTerminacionEstimada ?? null,
  );
  /** El plazo ya pasó: solo se registran pagos con fecha hasta el fin de la ejecución. */
  protected readonly plazoCumplido = computed(() => {
    const fin = this.finEjecucion();
    return !!fin && fin < hoyIso();
  });
  /**
   * Por qué no se puede registrar un pago nuevo (null si se puede): sin número de pagos pactados, o
   * con todos los pactados ya registrados. Corregir el último sí se puede.
   */
  protected readonly motivoSinPagoNuevo = computed<string | null>(() => {
    const pactados = this.contrato()?.numeroPagos ?? null;
    if (!pactados) {
      return 'Registre el número de pagos pactados en el contrato: sin él no se registran pagos.';
    }
    if (this.filas().length >= pactados) {
      return pactados === 1
        ? 'Ya se registró el único pago pactado: el contrato no admite más pagos.'
        : `Ya se registraron los ${pactados} pagos pactados: el contrato no admite más pagos.`;
    }
    return null;
  });
  /** Se puede registrar un pago nuevo. */
  protected readonly puedeRegistrarNuevo = computed(() => this.registra() && !this.motivoSinPagoNuevo());
  /**
   * Con el acta final registrada (aunque aún no llegue) el último pago no se borra: el acta exige los
   * pagos pactados. Liquidado, ni siquiera se muestra la columna de acciones.
   */
  protected readonly puedeBorrarUltimo = computed(() => !!this.ultimo() && !this.contrato()?.fechaActaFinal);
  /** Lo que se puede pagar sin dejar el saldo negativo (al corregir, cuenta el valor anterior del pago). */
  protected readonly disponible = computed(() => {
    const saldo = this.resumen()?.saldo;
    if (saldo === null || saldo === undefined) {
      return null;
    }
    return Math.round((saldo + (this.editando()?.valor ?? 0)) * 100) / 100;
  });

  constructor() {
    // El backend rechazó el pago porque el contrato se suspendió con la pantalla abierta.
    inject(ContratoSuspendidoService)
      .rechazado$.pipe(takeUntilDestroyed())
      .subscribe((id) => {
        if (id === this.contrato()?.id) {
          this.editando.set(null);
          this.limpiarFormulario();
          this.modal?.hide();
          this.recargar();
        }
      });
    this.destroyRef.onDestroy(() => {
      const elemento = this.modalBorrar()?.nativeElement;
      if (this.modal && elemento && this.modalCerrando) {
        elemento.addEventListener('hidden.bs.modal', () => this.modal?.dispose(), { once: true });
      } else {
        this.modal?.dispose();
      }
    });
  }

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.recargar(() => this.cargando.set(false));
  }

  /** El resumen (saldo, avances) lo calcula el backend: tras cada cambio se piden el contrato y los pagos. */
  private recargar(alTerminar?: () => void): void {
    const id = Number(this.contratoId());
    forkJoin({ contrato: this.contratos.consultar(id), pagos: this.servicio.listar(id) }).subscribe({
      next: ({ contrato, pagos }) => {
        this.contrato.set(contrato);
        this.pagos.set(pagos);
        alTerminar?.();
      },
      error: (error: unknown) => {
        const respuesta = aErrorRespuesta(error);
        if (this.contrato()) {
          // Ya había datos: el cambio se guardó, solo falló la actualización de la pantalla.
          this.notificaciones.error('No se pudo actualizar el resumen', `${respuesta.mensaje} Recargue la página.`);
        } else {
          this.errorCarga.set(respuesta);
        }
        alTerminar?.();
      },
    });
  }

  // ------------------------------------------------------------------ formulario

  protected mensajeError(campo: 'valor' | 'fecha'): string | null {
    const control = this.formulario.controls[campo];
    if (!(this.intento() || control.touched)) {
      return null;
    }
    const e = control.errors;
    if (e?.['servidor']) return e['servidor'] as string;
    if (campo === 'valor') {
      if (e?.['required']) return 'Escriba el valor del pago.';
      if (e?.['min']) return 'El valor debe ser mayor que cero.';
      if (e?.['max']) return 'El valor es demasiado grande.';
      if (e?.['centavos']) return 'Escriba el valor en pesos, sin centavos.';
      const disponible = this.disponible();
      const valor = this.formulario.controls.valor.value;
      if (valor !== null && disponible !== null && valor > disponible) {
        return `Supera el saldo del contrato (${formatearPesos(disponible)}).`;
      }
      return null;
    }
    if (e?.['required']) return 'Escriba la fecha del pago.';
    const inicio = this.contrato()?.fechaInicio;
    const fecha = this.formulario.controls.fecha.value;
    if (inicio && fecha && fecha < inicio) {
      return `No puede ser anterior al inicio del contrato (${formatearFecha(inicio)}).`;
    }
    const fin = this.finEjecucion();
    if (fin && fecha && fecha > fin) {
      return `No puede ser posterior al fin de la ejecución (${formatearFecha(fin)}): el contrato ya cumplió su plazo.`;
    }
    return null;
  }

  protected corregir(pago: Pago): void {
    this.editando.set(pago);
    this.formulario.reset({ valor: pago.valor, fecha: pago.fecha });
    this.intento.set(false);
    this.errorGeneral.set(null);
    afterNextRender(() => document.getElementById('pago-valor')?.focus(), { injector: this.injector });
  }

  protected cancelarCorreccion(): void {
    this.editando.set(null);
    this.limpiarFormulario();
  }

  protected guardar(): void {
    const contrato = this.contrato();
    this.intento.set(true);
    this.errorGeneral.set(null);
    if (!contrato || this.guardando() || this.formulario.invalid || this.mensajeError('valor') || this.mensajeError('fecha')) {
      this.formulario.markAllAsTouched();
      afterNextRender(() => document.querySelector<HTMLElement>('.registro [aria-invalid="true"]')?.focus(), {
        injector: this.injector,
      });
      return;
    }
    const { valor, fecha } = this.formulario.getRawValue();
    const peticion = { valor: Number(valor), fecha };
    const editando = this.editando();
    this.guardando.set(true);
    const solicitud = editando
      ? this.servicio.actualizar(contrato.id, editando.id, peticion)
      : this.servicio.crear(contrato.id, peticion);
    solicitud.subscribe({
      next: (pago) => {
        this.guardando.set(false);
        this.editando.set(null);
        this.limpiarFormulario();
        this.notificaciones.exito(
          editando ? `Se corrigió el pago ${pago.numero}` : `Se registró el pago ${pago.numero}`,
          pago.saldo !== null ? `Saldo del contrato: ${formatearPesos(pago.saldo)}.` : undefined,
        );
        this.recargar();
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        this.mostrarErrorServidor(aErrorRespuesta(error));
      },
    });
  }

  private mostrarErrorServidor(error: ErrorRespuesta): void {
    const { valor, fecha } = this.formulario.controls;
    let ubicado = false;
    for (const [clave, mensaje] of Object.entries(error.errores ?? {})) {
      if (clave === 'valor' || clave === 'fecha') {
        this.formulario.controls[clave].setErrors({ servidor: mensaje });
        ubicado = true;
      }
    }
    const m = error.mensaje.toLowerCase();
    if (!ubicado && m.includes('saldo')) {
      valor.setErrors({ servidor: error.mensaje });
      ubicado = true;
    } else if (!ubicado && m.includes('fecha del pago')) {
      fecha.setErrors({ servidor: error.mensaje });
      ubicado = true;
    }
    if (!ubicado) {
      this.errorGeneral.set(error.mensaje);
    }
  }

  private limpiarFormulario(): void {
    this.formulario.reset({ valor: null, fecha: '' });
    this.intento.set(false);
    this.errorGeneral.set(null);
  }

  // ------------------------------------------------------------------ borrar el último

  protected abrirBorrar(): void {
    this.errorBorrar.set(null);
    const elemento = this.modalBorrar()?.nativeElement;
    if (!elemento) {
      return;
    }
    if (!this.modal) {
      this.modal = new Modal(elemento);
      elemento.addEventListener('hide.bs.modal', () => (this.modalCerrando = true));
      elemento.addEventListener('hidden.bs.modal', () => (this.modalCerrando = false));
    }
    this.modal.show();
  }

  protected borrar(): void {
    const contrato = this.contrato();
    const ultimo = this.ultimo();
    if (!contrato || !ultimo || this.borrando()) {
      return;
    }
    this.borrando.set(true);
    this.servicio.eliminar(contrato.id, ultimo.id).subscribe({
      next: () => {
        this.borrando.set(false);
        this.modal?.hide();
        if (this.editando()?.id === ultimo.id) {
          this.cancelarCorreccion();
        }
        this.notificaciones.exito(`Se borró el pago ${ultimo.numero}`, 'El saldo del contrato se recalculó.');
        this.recargar();
      },
      error: (error: unknown) => {
        this.borrando.set(false);
        this.errorBorrar.set(aErrorRespuesta(error).mensaje);
      },
    });
  }
}
