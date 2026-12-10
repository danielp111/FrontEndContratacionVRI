import { Component, DestroyRef, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Modal } from 'bootstrap';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { formatearFecha, formatearFechaHora, formatearNumero } from '@shared/utilidades/formato';
import { entero } from '@shared/utilidades/validadores';

import {
  FORMULARIOS_SIRECI,
  FormularioSireci,
  MESES,
  PeriodoSireci,
  clavePeriodo,
  nombreFormulario,
  textoPeriodo,
  tituloPeriodo,
} from '../../modelos/reporte-sireci';
import { ReporteSireciService } from '../../servicios/reporte-sireci.service';

/** Mes en curso según el reloj del navegador (el backend usa la hora de Colombia). */
function mesActual(): { anio: number; mes: number } {
  const hoy = new Date();
  return { anio: hoy.getFullYear(), mes: hoy.getMonth() + 1 };
}

/** "3 contratos", "1 convenio". */
function cantidad(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/**
 * Reporte SIRECI por mes, con sus dos formularios: F5.2 (contratos) y F5.4 (convenios). Los periodos
 * generados (ver y descargar cada Excel, ADMIN y VICERRECTOR) y, para el ADMIN, generar un mes. Solo se puede generar un mes nuevo o volver a generar el último:
 * cada periodo suma una vez a las veces reportado de sus contratos.
 */
@Component({
  selector: 'app-sireci-periodos',
  imports: [ReactiveFormsModule, RouterLink, TooltipDirective],
  templateUrl: './sireci-periodos.component.html',
  styleUrl: './sireci-periodos.component.scss',
})
export class SireciPeriodosComponent {
  private readonly servicio = inject(ReporteSireciService);
  private readonly notificaciones = inject(NotificacionService);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly meses = MESES;
  protected readonly tituloPeriodo = tituloPeriodo;
  protected readonly textoPeriodo = textoPeriodo;
  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearFechaHora = formatearFechaHora;
  protected readonly formatearNumero = formatearNumero;
  protected readonly formularios = FORMULARIOS_SIRECI;
  protected readonly nombreFormulario = nombreFormulario;

  protected readonly periodos = signal<PeriodoSireci[]>([]);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly generando = signal(false);
  protected readonly errorGenerar = signal<string | null>(null);
  /** Resultado de la última generación, con sus advertencias. */
  protected readonly resultado = signal<PeriodoSireci | null>(null);
  /** Excel que se está descargando ("2026-11-F5_4"), o null. */
  protected readonly descargando = signal<string | null>(null);

  private readonly actual = mesActual();
  /** Por defecto, el último mes terminado. */
  private readonly sugerido = this.actual.mes === 1
    ? { anio: this.actual.anio - 1, mes: 12 }
    : { anio: this.actual.anio, mes: this.actual.mes - 1 };

  protected readonly formulario = new FormGroup({
    mes: new FormControl(this.sugerido.mes, { nonNullable: true }),
    anio: new FormControl<number | null>(this.sugerido.anio, [
      Validators.required,
      Validators.min(2000),
      Validators.max(2100),
      entero,
    ]),
  });
  private readonly elegido = toSignal(this.formulario.valueChanges, { initialValue: this.formulario.getRawValue() });

  /** El periodo más reciente generado. */
  protected readonly ultimo = computed(() => this.periodos()[0] ?? null);

  /** Periodo elegido, si el año es válido. */
  protected readonly periodoElegido = computed(() => {
    const { anio, mes } = this.elegido();
    return this.formulario.controls.anio.valid && anio && mes ? { anio: Number(anio), mes: Number(mes) } : null;
  });

  /** ¿El periodo elegido ya se generó? Generarlo de nuevo reemplaza sus filas. */
  protected readonly yaGenerado = computed(() => {
    const p = this.periodoElegido();
    return !!p && this.periodos().some((x) => x.anio === p.anio && x.mes === p.mes);
  });

  /** ¿Es el mes en curso? Se puede generar, pero aún no termina. */
  protected readonly esMesEnCurso = computed(() => {
    const p = this.periodoElegido();
    return !!p && p.anio === this.actual.anio && p.mes === this.actual.mes;
  });

  /** Las mismas reglas del backend, para avisar antes de enviar. */
  protected readonly errorPeriodo = computed(() => {
    const p = this.periodoElegido();
    if (!p) {
      return null;
    }
    if (clavePeriodo(p.anio, p.mes) > clavePeriodo(this.actual.anio, this.actual.mes)) {
      return `${tituloPeriodo(p.anio, p.mes)} aún no empieza: elija un mes hasta ${textoPeriodo(this.actual.anio, this.actual.mes)}.`;
    }
    const u = this.ultimo();
    if (u && clavePeriodo(p.anio, p.mes) < clavePeriodo(u.anio, u.mes)) {
      return (
        `Ya se generó ${textoPeriodo(u.anio, u.mes)}: solo puede volver a generar ese mes o generar uno posterior, ` +
        'para no cambiar las veces reportado de los meses siguientes.'
      );
    }
    return null;
  });

  private readonly modalRegenerar = viewChild<ElementRef<HTMLElement>>('modalRegenerar');
  private modal?: Modal;
  /** Evento que cierra la animación en curso del modal (abriendo o cerrando), o null si está quieto. */
  private finAnimacion: 'shown.bs.modal' | 'hidden.bs.modal' | null = null;

  constructor() {
    this.cargar();
    // Bootstrap falla si el modal se descarta a mitad de una animación: en ese caso, al terminarla.
    inject(DestroyRef).onDestroy(() => {
      const elemento = this.modalRegenerar()?.nativeElement;
      if (this.modal && elemento && this.finAnimacion) {
        elemento.addEventListener(this.finAnimacion, () => this.modal?.dispose(), { once: true });
      } else {
        this.modal?.dispose();
      }
    });
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.listarPeriodos().subscribe({
      next: (periodos) => {
        this.periodos.set(periodos);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected mensajeAnio(): string | null {
    const c = this.formulario.controls.anio;
    if (!c.errors || !c.touched) {
      return null;
    }
    return c.errors['required'] ? 'Escriba el año.' : 'Escriba un año entre 2000 y 2100.';
  }

  // ------------------------------------------------------------------ generar

  /** Un periodo ya generado se confirma antes de reemplazarlo. */
  protected solicitarGenerar(): void {
    this.errorGenerar.set(null);
    this.formulario.markAllAsTouched();
    if (!this.periodoElegido() || this.errorPeriodo() || this.generando()) {
      return;
    }
    if (this.yaGenerado()) {
      this.abrirModal();
    } else {
      this.generar();
    }
  }

  protected generar(): void {
    const p = this.periodoElegido();
    if (!p || this.generando()) {
      return;
    }
    this.generando.set(true);
    this.errorGenerar.set(null);
    this.servicio.generar(p.anio, p.mes).subscribe({
      next: (generado) => {
        this.generando.set(false);
        this.modal?.hide();
        if (generado.contratos + generado.convenios === 0) {
          this.resultado.set(null);
          this.notificaciones.info(
            'Sin contratos ni convenios para reportar',
            `En ${textoPeriodo(p.anio, p.mes)} no hay contratos ni convenios suscritos y vivos: no se generó el reporte.`,
          );
        } else {
          this.resultado.set(generado);
          this.notificaciones.exito(
            'Reporte SIRECI generado',
            `${tituloPeriodo(p.anio, p.mes)}: ${cantidad(generado.contratos, 'contrato', 'contratos')} (F5.2) y ` +
              `${cantidad(generado.convenios, 'convenio', 'convenios')} (F5.4).`,
          );
        }
        this.cargar();
      },
      error: (error: unknown) => {
        this.generando.set(false);
        this.modal?.hide();
        this.errorGenerar.set(aErrorRespuesta(error).mensaje);
      },
    });
  }

  private abrirModal(): void {
    const elemento = this.modalRegenerar()?.nativeElement;
    if (!elemento) {
      return;
    }
    if (!this.modal) {
      this.modal = new Modal(elemento);
      elemento.addEventListener('show.bs.modal', () => (this.finAnimacion = 'shown.bs.modal'));
      elemento.addEventListener('hide.bs.modal', () => (this.finAnimacion = 'hidden.bs.modal'));
      elemento.addEventListener('shown.bs.modal', () => (this.finAnimacion = null));
      elemento.addEventListener('hidden.bs.modal', () => (this.finAnimacion = null));
    }
    this.modal.show();
  }

  // ------------------------------------------------------------------ descargar

  protected claveDe(p: { anio: number; mes: number }): string {
    return `${p.anio}-${p.mes}`;
  }

  protected claveDescarga(p: { anio: number; mes: number }, formulario: FormularioSireci): string {
    return `${this.claveDe(p)}-${formulario}`;
  }

  /** Un formulario sin filas en el mes también se descarga: el Excel sale con la fila "2 NO". */
  protected descargar(p: { anio: number; mes: number }, formulario: FormularioSireci = 'F5_2'): void {
    if (this.descargando()) {
      return;
    }
    this.descargando.set(this.claveDescarga(p, formulario));
    this.servicio.guardarExcel(p.anio, p.mes, formulario).subscribe({
      next: () => this.descargando.set(null),
      error: (error: unknown) => {
        this.descargando.set(null);
        const e = aErrorRespuesta(error);
        this.notificaciones.error(
          'No se pudo descargar el Excel',
          e.codigoHttp === 404
            ? `No hay reporte generado para ${textoPeriodo(p.anio, p.mes)}. Genérelo primero.`
            : e.mensaje,
        );
      },
    });
  }
}
