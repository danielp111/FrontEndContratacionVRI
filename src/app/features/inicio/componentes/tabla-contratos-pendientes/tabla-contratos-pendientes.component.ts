import { LocationStrategy } from '@angular/common';
import {
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { PaginaRespuesta } from '@core/modelos/pagina-respuesta';
import { NumeroContratoComponent } from '@features/contratos/componentes/numero-contrato/numero-contrato.component';
import { ContratoFila, ETIQUETAS_ESTADO, claseEstado } from '@features/contratos/modelos/contrato';
import { ContratoService } from '@features/contratos/servicios/contrato.service';
import { PaginadorComponent } from '@shared/componentes/paginador/paginador.component';
import { formatearNumero } from '@shared/utilidades/formato';

/** Filas por página al empezar. */
export const TAMANIO_PENDIENTES = 10;

/** Qué contratos pedir; un objeto nuevo vuelve a consultar desde la primera página. */
export interface ConsultaPendientes {
  /** Solo los de este tipo; sin él, todos los que el usuario puede ver (el abogado, los suyos). */
  tipoContratoId?: number;
}

/**
 * Tabla paginada de contratos con observaciones pendientes y cuántas tiene cada uno
 * (`GET /api/contratos?conObservaciones=true`, con `tipoContratoId` si se indica). A un abogado el
 * backend le devuelve solo los suyos. La usan el modal «Ver contratos» del administrador y la sección
 * del abogado en el inicio.
 *
 * El número enlaza al expediente con un `href` normal (sirve para abrirlo en otra pestaña); el clic
 * normal no navega aquí: emite `abrir` y el contenedor decide (el modal se cierra antes de navegar).
 */
@Component({
  selector: 'app-tabla-contratos-pendientes',
  imports: [NumeroContratoComponent, PaginadorComponent],
  templateUrl: './tabla-contratos-pendientes.component.html',
  styleUrl: './tabla-contratos-pendientes.component.scss',
})
export class TablaContratosPendientesComponent {
  private readonly contratos = inject(ContratoService);
  private readonly router = inject(Router);
  private readonly ubicacion = inject(LocationStrategy);

  readonly consulta = input.required<ConsultaPendientes>();
  /** Descripción de la tabla para lectores de pantalla. */
  readonly descripcion = input.required<string>();
  /** Muestra el abogado responsable (no hace falta cuando son los contratos del propio abogado). */
  readonly columnaAbogado = input(true);
  readonly tituloVacio = input('No hay contratos con observaciones pendientes');
  readonly textoVacio = input('');
  /** Clic normal en el número de un contrato. */
  readonly abrir = output<ContratoFila>();

  protected readonly etiquetasEstado = ETIQUETAS_ESTADO;
  protected readonly claseEstado = claseEstado;
  protected readonly formatearNumero = formatearNumero;

  protected readonly pagina = signal(0);
  protected readonly tamanio = signal(TAMANIO_PENDIENTES);
  protected readonly resultado = signal<PaginaRespuesta<ContratoFila> | null>(null);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);

  private peticion?: Subscription;

  constructor() {
    // Cada consulta nueva empieza de cero.
    effect(() => {
      this.consulta();
      untracked(() => {
        this.pagina.set(0);
        this.tamanio.set(TAMANIO_PENDIENTES);
        this.resultado.set(null);
        this.cargar();
      });
    });
    inject(DestroyRef).onDestroy(() => this.peticion?.unsubscribe());
  }

  protected cargar(): void {
    this.peticion?.unsubscribe();
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.peticion = this.contratos
      .buscar({
        ...this.consulta(),
        conObservaciones: true,
        pagina: this.pagina(),
        tamanio: this.tamanio(),
      })
      .subscribe({
        next: (pagina) => {
          this.resultado.set(pagina);
          this.cargando.set(false);
        },
        error: (error: unknown) => {
          this.errorCarga.set(aErrorRespuesta(error));
          this.cargando.set(false);
        },
      });
  }

  /** Deja de esperar la respuesta en curso (el modal, al cerrarse). */
  cancelar(): void {
    this.peticion?.unsubscribe();
  }

  protected irAPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.cargar();
  }

  protected cambiarTamanio(tamanio: number): void {
    this.tamanio.set(tamanio);
    this.pagina.set(0);
    this.cargar();
  }

  protected hrefExpediente(contrato: ContratoFila): string {
    return this.ubicacion.prepareExternalUrl(
      this.router.serializeUrl(this.router.createUrlTree(['/contratos', contrato.id])),
    );
  }

  /** Con Ctrl, Shift, Alt o el botón central, el navegador abre el enlace en otra pestaña. */
  protected alHacerClic(evento: MouseEvent, contrato: ContratoFila): void {
    if (
      evento.button !== 0 ||
      evento.ctrlKey ||
      evento.metaKey ||
      evento.shiftKey ||
      evento.altKey
    ) {
      return;
    }
    evento.preventDefault();
    this.abrir.emit(contrato);
  }
}
