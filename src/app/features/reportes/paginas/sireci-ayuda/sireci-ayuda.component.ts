import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { ETIQUETAS_ESTADO, claseEstado } from '@features/contratos/modelos/contrato';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { formatearFecha, formatearNumero } from '@shared/utilidades/formato';
import { PaginacionLocal } from '@shared/utilidades/paginacion-local';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { entero } from '@shared/utilidades/validadores';

import {
  ContratoVistaPrevia,
  MESES,
  VistaPreviaSireci,
  clavePeriodo,
  nombreFormulario,
  textoPeriodo,
  tituloPeriodo,
} from '../../modelos/reporte-sireci';
import { ReporteSireciService } from '../../servicios/reporte-sireci.service';

/** "3 contratos", "1 convenio". */
function cantidad(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`;
}

/**
 * ¿Qué contratos van al SIRECI? Explica la regla de los dos formularios (F5.2 y F5.4) y, con la vista
 * previa, muestra para un mes qué contratos entrarían y cuáles no, con el motivo, usando los datos de
 * hoy y sin generar nada (ADMIN y VICERRECTOR).
 */
@Component({
  selector: 'app-sireci-ayuda',
  imports: [ReactiveFormsModule, RouterLink, PaginadorComponent],
  templateUrl: './sireci-ayuda.component.html',
  styleUrl: './sireci-ayuda.component.scss',
})
export class SireciAyudaComponent {
  private readonly servicio = inject(ReporteSireciService);

  protected readonly meses = MESES;
  protected readonly etiquetaEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;
  protected readonly nombreFormulario = nombreFormulario;
  protected readonly formatearFecha = formatearFecha;
  protected readonly formatearNumero = formatearNumero;
  protected readonly tituloPeriodo = tituloPeriodo;
  protected readonly textoPeriodo = textoPeriodo;
  protected readonly cantidad = cantidad;

  private readonly actual = (() => {
    const hoy = new Date();
    return { anio: hoy.getFullYear(), mes: hoy.getMonth() + 1 };
  })();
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

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  private readonly textoBusqueda = toSignal(this.busqueda.valueChanges, { initialValue: '' });

  protected readonly previa = signal<VistaPreviaSireci | null>(null);
  protected readonly cargando = signal(false);
  protected readonly error = signal<ErrorRespuesta | null>(null);
  /** Aviso del formulario antes de consultar (mes futuro). */
  protected readonly errorPeriodo = signal<string | null>(null);

  protected readonly entran = computed(() => this.filtrar(this.previa()?.entran ?? []));
  protected readonly noEntran = computed(() => this.filtrar(this.previa()?.noEntran ?? []));
  protected readonly buscando = computed(() => normalizarParaBusqueda(this.textoBusqueda()) !== '');

  /** Cada tabla se pagina en el navegador (10, 20 o 50 por página). */
  protected readonly paginacionEntran = new PaginacionLocal(this.entran);
  protected readonly paginacionNoEntran = new PaginacionLocal(this.noEntran);

  constructor() {
    // Una búsqueda nueva vuelve a la primera página de las dos tablas.
    this.busqueda.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.reiniciarPaginas());
    this.consultar();
  }

  private reiniciarPaginas(): void {
    this.paginacionEntran.reiniciar();
    this.paginacionNoEntran.reiniciar();
  }

  protected mensajeAnio(): string | null {
    const c = this.formulario.controls.anio;
    if (!c.errors || !c.touched) {
      return null;
    }
    return c.errors['required'] ? 'Escriba el año.' : 'Escriba un año entre 2000 y 2100.';
  }

  protected consultar(): void {
    this.formulario.markAllAsTouched();
    this.errorPeriodo.set(null);
    const { anio, mes } = this.formulario.getRawValue();
    if (this.formulario.invalid || !anio || this.cargando()) {
      return;
    }
    if (clavePeriodo(anio, mes) > clavePeriodo(this.actual.anio, this.actual.mes)) {
      this.errorPeriodo.set(
        `${tituloPeriodo(anio, mes)} aún no empieza: elija un mes hasta ${textoPeriodo(this.actual.anio, this.actual.mes)}.`,
      );
      return;
    }
    this.cargando.set(true);
    this.error.set(null);
    this.servicio.vistaPrevia(Number(anio), mes).subscribe({
      next: (previa) => {
        this.previa.set(previa);
        this.reiniciarPaginas();
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.previa.set(null);
        this.error.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  /** Busca en el número, el contratista y el motivo, sin tildes ni mayúsculas. */
  private filtrar(contratos: ContratoVistaPrevia[]): ContratoVistaPrevia[] {
    const texto = normalizarParaBusqueda(this.textoBusqueda());
    if (!texto) {
      return contratos;
    }
    return contratos.filter((c) =>
      normalizarParaBusqueda(`${c.numero} ${c.contratista ?? ''} ${c.motivo}`).includes(texto),
    );
  }
}
