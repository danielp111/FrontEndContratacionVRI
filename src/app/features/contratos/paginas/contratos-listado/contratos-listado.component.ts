import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, map, merge, of, switchMap, tap } from 'rxjs';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { PaginaRespuesta, paginaVacia } from '@core/modelos/pagina-respuesta';
import { Abogado, nombreCompleto } from '@features/abogados/modelos/abogado';
import { AbogadoService } from '@features/abogados/servicios/abogado.service';
import { TipoContrato } from '@features/maestros/tipos-contrato/modelos/tipo-contrato';
import { TipoContratoService } from '@features/maestros/tipos-contrato/servicios/tipo-contrato.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { TooltipDirective } from '@shared/directivas/tooltip.directive';
import { formatearPesos, formatearPorcentaje } from '@shared/utilidades/formato';
import { OcupaFilaDirective } from '@shared/directivas/ocupa-fila.directive';

import { NumeroContratoComponent } from '../../componentes/numero-contrato/numero-contrato.component';
import {
  ContratoFila,
  ESTADOS_CONTRATO,
  ETIQUETAS_ESTADO,
  EstadoContrato,
  FiltroContratos,
  claseEstado,
  separarBusquedaContrato,
} from '../../modelos/contrato';
import { ContratoService } from '../../servicios/contrato.service';

/** Espera tras la última tecla antes de buscar. */
export const ESPERA_BUSQUEDA_MS = 300;
const TAMANIO_INICIAL = 10;

type Resultado = { pagina: PaginaRespuesta<ContratoFila> } | { error: ErrorRespuesta };

/**
 * Listado de contratos con búsqueda por número u objeto, contratista, vigencia, estado y tipo, y
 * paginación en el servidor (año y consecutivo descendentes). Compartido por los roles:
 * - ADMIN: todos los contratos, con filtro y columna de abogado responsable.
 * - ABOGADO: solo los suyos (el backend filtra por `responsable_id`) y el botón «Nuevo contrato».
 */
@Component({
  selector: 'app-contratos-listado',
  imports: [NumeroContratoComponent, OcupaFilaDirective, PaginadorComponent, ReactiveFormsModule, RouterLink, TooltipDirective],
  templateUrl: './contratos-listado.component.html',
  styleUrl: './contratos-listado.component.scss',
})
export class ContratosListadoComponent {
  private readonly servicio = inject(ContratoService);
  protected readonly esAdmin = inject(UsuarioActualService).esAdmin;

  protected readonly estados = ESTADOS_CONTRATO;
  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;
  protected readonly formatearPesos = formatearPesos;
  protected readonly formatearPorcentaje = formatearPorcentaje;
  protected readonly anios = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i);

  /** Listas de los filtros; si fallan, el filtro queda vacío y el listado sigue funcionando. */
  protected readonly tipos = toSignal(
    inject(TipoContratoService).listarTipos().pipe(catchError(() => of<TipoContrato[]>([]))),
    { initialValue: [] },
  );
  /** Solo el ADMIN filtra por abogado: el abogado ve únicamente los suyos. */
  protected readonly abogados = toSignal(
    (this.esAdmin() ? inject(AbogadoService).listar() : of<Abogado[]>([]))
      .pipe(
        map((lista) => lista.map((a: Abogado) => ({ id: a.id, nombre: nombreCompleto(a) }))),
        catchError(() => of([])),
      ),
    { initialValue: [] },
  );

  protected readonly filtros = new FormGroup({
    buscar: new FormControl('', { nonNullable: true }),
    contratista: new FormControl('', { nonNullable: true }),
    anio: new FormControl('', { nonNullable: true }),
    estado: new FormControl<EstadoContrato | ''>('', { nonNullable: true }),
    tipoContratoId: new FormControl('', { nonNullable: true }),
    responsableId: new FormControl('', { nonNullable: true }),
  });

  /** Filtros ya aplicados (los textos, después de la espera). */
  private readonly buscar = signal('');
  private readonly contratista = signal('');
  private readonly selecciones = signal({ anio: '', estado: '', tipoContratoId: '', responsableId: '' });
  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(TAMANIO_INICIAL);
  private readonly recargas = signal(0);

  protected readonly resultado = signal<PaginaRespuesta<ContratoFila>>(paginaVacia(TAMANIO_INICIAL));
  protected readonly cargando = signal(true);
  protected readonly cargado = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);

  protected readonly hayFiltros = computed(
    () => this.buscar() !== '' || this.contratista() !== '' || Object.values(this.selecciones()).some((v) => v !== ''),
  );

  private readonly consulta = computed<FiltroContratos & { recarga: number }>(() => {
    const s = this.selecciones();
    return {
      ...separarBusquedaContrato(this.buscar()),
      contratista: this.contratista() || undefined,
      anio: s.anio ? Number(s.anio) : undefined,
      estado: (s.estado || undefined) as EstadoContrato | undefined,
      tipoContratoId: s.tipoContratoId ? Number(s.tipoContratoId) : undefined,
      responsableId: s.responsableId ? Number(s.responsableId) : undefined,
      pagina: this.pagina(),
      tamanio: this.tamanio(),
      recarga: this.recargas(),
    };
  });

  constructor() {
    const { buscar, contratista, anio, estado, tipoContratoId, responsableId } = this.filtros.controls;
    const conEspera = (control: FormControl<string>) =>
      control.valueChanges.pipe(debounceTime(ESPERA_BUSQUEDA_MS), map((t) => t.trim()), distinctUntilChanged());
    const seleccion = merge(anio.valueChanges, estado.valueChanges, tipoContratoId.valueChanges, responsableId.valueChanges);

    merge(
      conEspera(buscar).pipe(map((valor) => () => this.buscar.set(valor))),
      conEspera(contratista).pipe(map((valor) => () => this.contratista.set(valor))),
      seleccion.pipe(
        map(() => () => {
          const v = this.filtros.getRawValue();
          this.selecciones.set({ anio: v.anio, estado: v.estado, tipoContratoId: v.tipoContratoId, responsableId: v.responsableId });
        }),
      ),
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

  protected limpiarFiltros(): void {
    this.filtros.reset(undefined, { emitEvent: false });
    this.buscar.set('');
    this.contratista.set('');
    this.selecciones.set({ anio: '', estado: '', tipoContratoId: '', responsableId: '' });
    this.pagina.set(0);
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
  }
}
