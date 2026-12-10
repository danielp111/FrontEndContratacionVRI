import { Component, computed, input } from '@angular/core';

import { formatearFecha, formatearNumero, formatearPesos, formatearPorcentaje } from '@shared/utilidades/formato';

import { ResumenContrato } from '../../modelos/contrato';

interface Dato {
  id: string;
  etiqueta: string;
  valor: string;
  ayuda?: string;
}

const TIPOS_ADICION: Record<string, string> = {
  VALOR: 'En valor',
  TIEMPO: 'En tiempo',
  VALOR_TIEMPO: 'En valor y tiempo',
  SIN_ADICION: 'Sin adiciones',
};

/**
 * Campos calculados del contrato (no se guardan ni se editan): valor final, saldo, avances…
 * Se muestran como campos de solo lectura con `.vri-campo-calculado`.
 */
@Component({
  selector: 'app-resumen-contrato',
  template: `
    @if (datos(); as lista) {
      <div class="row g-3">
        @for (dato of lista; track dato.id) {
          <div class="col-sm-6 col-lg-4">
            <label class="form-label" [for]="'resumen-' + dato.id">{{ dato.etiqueta }}</label>
            <input
              class="form-control vri-campo-calculado"
              type="text"
              readonly
              [id]="'resumen-' + dato.id"
              [value]="dato.valor || '—'"
              [attr.aria-describedby]="dato.ayuda ? 'resumen-' + dato.id + '-ayuda' : null"
            />
            @if (dato.ayuda) {
              <div class="form-text" [id]="'resumen-' + dato.id + '-ayuda'">{{ dato.ayuda }}</div>
            }
          </div>
        }
      </div>
    } @else {
      <p class="text-secondary">El resumen se calcula al guardar el contrato.</p>
    }
  `,
})
export class ResumenContratoComponent {
  readonly resumen = input<ResumenContrato | null>(null);

  protected readonly datos = computed<Dato[] | null>(() => {
    const r = this.resumen();
    if (!r) {
      return null;
    }
    const dias = (n: number | null) => (n === null ? '' : `${formatearNumero(n)} días`);
    return [
      { id: 'valor-inicial', etiqueta: 'Valor inicial', valor: formatearPesos(r.valorInicial), ayuda: 'Valor sin IVA + IVA.' },
      { id: 'adiciones-valor', etiqueta: 'Adiciones en valor', valor: formatearPesos(r.adicionesValor) },
      { id: 'valor-final', etiqueta: 'Valor final', valor: formatearPesos(r.valorFinal), ayuda: 'Valor inicial + adiciones.' },
      { id: 'plazo', etiqueta: 'Plazo inicial', valor: dias(r.plazoDias) },
      { id: 'adiciones-dias', etiqueta: 'Adiciones en tiempo', valor: dias(r.adicionesDias) },
      { id: 'plazo-total', etiqueta: 'Plazo total', valor: dias(r.plazoTotal) },
      { id: 'tipo-adicion', etiqueta: 'Tipo de adición', valor: r.tipoAdicion ? (TIPOS_ADICION[r.tipoAdicion] ?? r.tipoAdicion) : '' },
      { id: 'anticipo', etiqueta: 'Anticipo', valor: formatearPesos(r.valorAnticipo) },
      {
        id: 'pagos',
        etiqueta: 'Pagos acumulados',
        valor: formatearPesos(r.pagosAcumulados),
        ayuda: `${r.pagosRegistrados} ${r.pagosRegistrados === 1 ? 'pago registrado' : 'pagos registrados'}${
          r.numeroPagosPactados !== null ? ` de ${r.numeroPagosPactados} pactados` : ''
        }.`,
      },
      { id: 'saldo', etiqueta: 'Saldo', valor: formatearPesos(r.saldo), ayuda: 'Valor final − pagos − anticipo.' },
      { id: 'valor-diario', etiqueta: 'Valor diario', valor: formatearPesos(r.valorDiario) },
      { id: 'dias-ejecutados', etiqueta: 'Días ejecutados', valor: formatearNumero(r.diasEjecutados) },
      { id: 'fisico-programado', etiqueta: 'Avance físico programado', valor: formatearPorcentaje(r.avanceFisicoProgramado) },
      { id: 'fisico-real', etiqueta: 'Avance físico real', valor: formatearPorcentaje(r.avanceFisicoReal) },
      {
        id: 'presupuestal-programado',
        etiqueta: 'Avance presupuestal programado',
        valor: formatearPorcentaje(r.avancePresupuestalProgramado),
      },
      { id: 'presupuestal-real', etiqueta: 'Avance presupuestal real', valor: formatearPorcentaje(r.avancePresupuestalReal) },
      {
        id: 'terminacion-estimada',
        etiqueta: 'Terminación estimada',
        valor: formatearFecha(r.fechaTerminacionEstimada),
        ayuda: 'Inicio + plazo total − 1, mientras no haya fecha de terminación efectiva.',
      },
      { id: 'semestre', etiqueta: 'Semestre en que finaliza', valor: r.semestreFinalizacion ?? '' },
    ];
  });
}
