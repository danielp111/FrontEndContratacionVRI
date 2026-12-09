import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, merge, of, switchMap, tap } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { PaginaRespuesta, paginaVacia } from '@core/modelos/pagina-respuesta';
import {
  ContratoFila,
  ETIQUETAS_ESTADO,
  EstadoContrato,
  FiltroContratos,
  claseEstado,
  separarBusquedaContrato,
} from '@features/contratos/modelos/contrato';
import { ContratoService } from '@features/contratos/servicios/contrato.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { formatearPesos, formatearPorcentaje } from '@shared/utilidades/formato';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

/** Espera tras la última tecla antes de buscar. */
export const ESPERA_BUSQUEDA_MS = 300;
const TAMANIO_INICIAL = 10;

/** Estados en los que un contrato tiene fecha de inicio y, por tanto, pagos. */
export const ESTADOS_CON_PAGOS: readonly EstadoContrato[] = ['EN_EJECUCION', 'SUSPENDIDO', 'TERMINADO', 'LIQUIDADO'];

type Resultado = { pagina: PaginaRespuesta<ContratoFila> } | { error: ErrorRespuesta };

/**
 * Contratos para registrar pagos: por defecto los que están en ejecución, con su valor final,
 * saldo y avance presupuestal. Paginado en el servidor.
 */
@Component({
  selector: 'app-pagos-listado',
  imports: [OcupaFilaDirective, ReactiveFormsModule, RouterLink, PaginadorComponent, TooltipDirective],
  templateUrl: './pagos-listado.component.html',
  styleUrl: './pagos-listado.component.scss',
})
export class PagosListadoComponent {
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;
  private readonly servicio = inject(ContratoService);

  protected readonly estados = ESTADOS_CON_PAGOS;
  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;
  protected readonly formatearPesos = formatearPesos;
  protected readonly formatearPorcentaje = formatearPorcentaje;

  protected readonly filtros = new FormGroup({
    buscar: new FormControl('', { nonNullable: true }),
    contratista: new FormControl('', { nonNullable: true }),
    estado: new FormControl<EstadoContrato>('EN_EJECUCION', { nonNullable: true }),
  });

  private readonly buscar = signal('');
  private readonly contratista = signal('');
  private readonly estado = signal<EstadoContrato>('EN_EJECUCION');
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(TAMANIO_INICIAL);
  private readonly recargas = signal(0);

  protected readonly resultado = signal<PaginaRespuesta<ContratoFila>>(paginaVacia(TAMANIO_INICIAL));
  protected readonly cargando = signal(true);
  protected readonly cargado = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);

  protected readonly hayBusqueda = computed(() => this.buscar() !== '' || this.contratista() !== '');

  private readonly consulta = computed<FiltroContratos & { recarga: number }>(() => ({
    ...separarBusquedaContrato(this.buscar()),
    contratista: this.contratista() || undefined,
    estado: this.estado(),
    pagina: this.pagina(),
    tamanio: this.tamanio(),
    recarga: this.recargas(),
  }));

  constructor() {
    const { buscar, contratista, estado } = this.filtros.controls;
    const conEspera = (control: FormControl<string>) =>
      control.valueChanges.pipe(debounceTime(ESPERA_BUSQUEDA_MS), map((t) => t.trim()), distinctUntilChanged());

    merge(
      conEspera(buscar).pipe(map((valor) => () => this.buscar.set(valor))),
      conEspera(contratista).pipe(map((valor) => () => this.contratista.set(valor))),
      estado.valueChanges.pipe(map((valor) => () => this.estado.set(valor))),
    )
      .pipe(takeUntilDestroyed())
      .subscribe((aplicar) => {
        aplicar();
        this.pagina.set(0);
      });

    toObservable(this.consulta)
      .pipe(
        tap(() => this.cargando.set(true)),
        switchMap(({ recarga: _recarga, ...filtro }) =>
          this.servicio.buscar(filtro).pipe(
            map((pagina): Resultado => ({ pagina })),
            catchError((error: unknown) => of<Resultado>({ error: aErrorRespuesta(error) })),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((respuesta) => {
        if ('pagina' in respuesta) {
          this.resultado.set(respuesta.pagina);
          this.errorCarga.set(null);
          this.cargado.set(true);
        } else {
          this.errorCarga.set(respuesta.error);
        }
        this.cargando.set(false);
      });
  }

  protected reintentar(): void {
    this.recargas.update((n) => n + 1);
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }
}
