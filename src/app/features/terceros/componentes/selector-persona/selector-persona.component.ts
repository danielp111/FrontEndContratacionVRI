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
import { catchError, debounceTime, distinctUntilChanged, map, of, switchMap, tap } from 'rxjs';

import { aErrorRespuesta } from '@core/modelos/error-respuesta';

import { PersonaElegida, TerceroResumen, documentoConDv, separarBusqueda } from '../../modelos/tercero';
import { TerceroService } from '../../servicios/tercero.service';

/** Espera tras la última tecla antes de buscar. */
export const ESPERA_SELECTOR_MS = 300;
/** Resultados que se ofrecen; si no aparece, se escribe más del nombre o el documento. */
export const RESULTADOS_SELECTOR = 8;
const MINIMO_CARACTERES = 2;

/**
 * Buscador de una persona natural activa para asignarla (representante legal, y luego director de
 * proyecto, supervisor u ordenador). Es un control de formulario: su valor es `PersonaElegida | null`.
 * Busca en el servidor (`GET /api/terceros?naturaleza=NATURAL&activo=true`) porque hay cientos de
 * terceros; el backend vuelve a validar que la persona exista, sea natural y esté activa.
 */
@Component({
  selector: 'app-selector-persona',
  imports: [ReactiveFormsModule],
  templateUrl: './selector-persona.component.html',
  styleUrl: './selector-persona.component.scss',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SelectorPersonaComponent), multi: true },
  ],
})
export class SelectorPersonaComponent implements ControlValueAccessor {
  /** Id del campo de búsqueda, para el `<label for>` del formulario. */
  readonly idCampo = input.required<string>();
  /** Ids de la ayuda y del error del formulario. */
  readonly describedBy = input<string | null>(null);
  readonly invalido = input(false);

  private readonly servicio = inject(TerceroService);
  private readonly injector = inject(Injector);

  protected readonly elegida = signal<PersonaElegida | null>(null);
  protected readonly deshabilitado = signal(false);
  protected readonly busqueda = new FormControl('', { nonNullable: true });
  /** null: aún no hay búsqueda (menos de dos caracteres). */
  protected readonly resultados = signal<TerceroResumen[] | null>(null);
  protected readonly buscando = signal(false);
  protected readonly errorBusqueda = signal<string | null>(null);
  protected readonly minimo = MINIMO_CARACTERES;

  private readonly campoBusqueda = viewChild<ElementRef<HTMLInputElement>>('campoBusqueda');

  private alCambiar: (valor: PersonaElegida | null) => void = () => undefined;
  protected alTocar: () => void = () => undefined;

  constructor() {
    this.busqueda.valueChanges
      .pipe(
        debounceTime(ESPERA_SELECTOR_MS),
        map((texto) => texto.trim()),
        distinctUntilChanged(),
        tap((texto) => {
          this.errorBusqueda.set(null);
          this.buscando.set(texto.length >= MINIMO_CARACTERES);
        }),
        switchMap((texto) =>
          texto.length < MINIMO_CARACTERES
            ? of(null)
            : this.servicio
                .buscar({
                  ...separarBusqueda(texto),
                  naturaleza: 'NATURAL',
                  activo: true,
                  pagina: 0,
                  tamanio: RESULTADOS_SELECTOR,
                })
                .pipe(
                  map((pagina) => pagina.contenido),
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

  protected documento(tercero: TerceroResumen): string {
    return documentoConDv(tercero.numeroDocumento, tercero.dv);
  }

  protected elegir(tercero: TerceroResumen): void {
    const persona: PersonaElegida = {
      id: tercero.id,
      nombre: tercero.nombreCompleto,
      documento: this.documento(tercero),
    };
    this.elegida.set(persona);
    this.busqueda.setValue('', { emitEvent: false });
    this.resultados.set(null);
    this.alCambiar(persona);
    this.alTocar();
  }

  protected quitar(): void {
    this.elegida.set(null);
    this.alCambiar(null);
    this.alTocar();
    // El campo de búsqueda aparece en el siguiente render: el foco pasa ahí para elegir otra persona.
    afterNextRender(() => this.campoBusqueda()?.nativeElement.focus(), { injector: this.injector });
  }

  writeValue(valor: PersonaElegida | null): void {
    this.elegida.set(valor ?? null);
  }

  registerOnChange(fn: (valor: PersonaElegida | null) => void): void {
    this.alCambiar = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.alTocar = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado.set(deshabilitado);
  }
}
