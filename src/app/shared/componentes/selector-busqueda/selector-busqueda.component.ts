import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  forwardRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { Observable, catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';

import { aErrorRespuesta } from '@core/modelos/error-respuesta';

/** Opción elegida: el id que se envía al backend y los textos que se muestran. */
export interface OpcionBusqueda {
  id: number;
  /** Texto principal ("ANA PÉREZ", "1052002 - Museo de Historia Natural"). */
  texto: string;
  /** Segunda línea ("CC 1061700", "Director: …"). */
  detalle?: string | null;
  /** Dato adicional para el formulario (p. ej. el nombre del rubro, que es la dependencia de afectación). */
  extra?: string | null;
}

/** Espera tras la última tecla antes de buscar. */
export const ESPERA_BUSQUEDA_SELECTOR_MS = 300;
/** Opciones que se muestran por defecto; si no aparece, se escribe más. */
export const RESULTADOS_BUSQUEDA = 8;

/**
 * Buscador en el servidor para elegir un registro de una lista larga (contratista, rubro, proyecto,
 * supervisor…). Es un control de formulario: su valor es `OpcionBusqueda | null`. La búsqueda la
 * hace la función `buscar`; el backend vuelve a validar lo elegido al guardar.
 */
@Component({
  selector: 'app-selector-busqueda',
  imports: [ReactiveFormsModule],
  templateUrl: './selector-busqueda.component.html',
  styleUrl: './selector-busqueda.component.scss',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectorBusquedaComponent), multi: true },
  ],
})
export class SelectorBusquedaComponent implements ControlValueAccessor {
  /** Id del campo de búsqueda, para el `<label for>` del formulario. */
  readonly idCampo = input.required<string>();
  readonly buscar = input.required<(texto: string) => Observable<OpcionBusqueda[]>>();
  readonly describedBy = input<string | null>(null);
  readonly invalido = input(false);
  readonly placeholder = input('Escriba para buscar');
  /** Mensaje cuando la búsqueda no trae nada: dice qué hacer. */
  readonly sinResultados = input('No hay resultados. Revise el texto.');
  /** Ícono de Material Symbols de la opción elegida. */
  readonly icono = input('search');
  /** Mínimo de caracteres para buscar (1 sirve para códigos numéricos). */
  readonly minimo = input(2);
  /** Opciones que se muestran; null = todas (listas locales cortas, con desplazamiento). */
  readonly maxResultados = input<number | null>(RESULTADOS_BUSQUEDA);

  private readonly injector = inject(Injector);

  protected readonly elegida = signal<OpcionBusqueda | null>(null);
  protected readonly deshabilitado = signal(false);
  protected readonly busqueda = new FormControl('', { nonNullable: true });
  /** null: aún no hay búsqueda. */
  protected readonly resultados = signal<OpcionBusqueda[] | null>(null);
  protected readonly buscando = signal(false);
  protected readonly errorBusqueda = signal<string | null>(null);

  private readonly campoBusqueda = viewChild<ElementRef<HTMLInputElement>>('campoBusqueda');

  private alCambiar: (valor: OpcionBusqueda | null) => void = () => undefined;
  protected alTocar: () => void = () => undefined;

  constructor() {
    this.busqueda.valueChanges
      .pipe(
        debounceTime(ESPERA_BUSQUEDA_SELECTOR_MS),
        map((texto) => texto.trim()),
        distinctUntilChanged(),
        tap((texto) => {
          this.errorBusqueda.set(null);
          this.buscando.set(texto.length >= this.minimo());
        }),
        switchMap((texto) =>
          texto.length < this.minimo()
            ? of(null)
            : this.buscar()(texto).pipe(
                map((opciones) => {
                  const max = this.maxResultados();
                  return max === null ? opciones : opciones.slice(0, max);
                }),
                catchError((error: unknown) => {
                  this.errorBusqueda.set(aErrorRespuesta(error).mensaje);
                  return of([]);
                }),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((resultados) => {
        this.resultados.set(resultados);
        this.buscando.set(false);
      });
  }

  protected elegir(opcion: OpcionBusqueda): void {
    this.elegida.set(opcion);
    this.busqueda.setValue('', { emitEvent: false });
    this.resultados.set(null);
    this.alCambiar(opcion);
    this.alTocar();
  }

  protected quitar(): void {
    this.elegida.set(null);
    this.alCambiar(null);
    this.alTocar();
    // El campo de búsqueda aparece en el siguiente render: el foco pasa ahí para elegir otro.
    afterNextRender(() => this.campoBusqueda()?.nativeElement.focus(), { injector: this.injector });
  }

  writeValue(valor: OpcionBusqueda | null): void {
    this.elegida.set(valor ?? null);
  }

  registerOnChange(fn: (valor: OpcionBusqueda | null) => void): void {
    this.alCambiar = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.alTocar = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado.set(deshabilitado);
  }
}
