import { Component, DestroyRef, ElementRef, computed, inject, input, model, signal, viewChild } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Modal } from 'bootstrap';
import { Observable, forkJoin, of } from 'rxjs';

import { ErrorRespuesta, aErrorRespuesta, mensajeDeCampo } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { CatalogoItem } from '@features/maestros/catalogos/modelos/catalogo';
import { hoyIso } from '@features/terceros/modelos/tercero';
import {
  OpcionBusqueda,
  SelectorBusquedaComponent,
} from '@shared/componentes/selector-busqueda/selector-busqueda.component';
import { formatearFecha } from '@shared/utilidades/formato';
import { normalizarParaBusqueda } from '@shared/utilidades/texto';
import { textoRecortado } from '@shared/utilidades/validadores';

import { LIMITES_POLIZA, OpcionSireci, Poliza, PolizaPeticion } from '../../modelos/contrato';
import { ContratoService } from '../../servicios/contrato.service';
import { GarantiaService } from '../../servicios/garantia.service';
import { BotonObservacionesComponent } from '../observaciones/boton-observaciones.component';

type CampoPoliza = 'numero' | 'aseguradoraId' | 'vigenciaHasta' | 'tipoGarantiaId' | 'riesgoAsegurado';
/** Campos que el backend valida contra las listas del SIRECI (errores 400 por campo). */
type CampoSireci = 'tipoGarantiaId' | 'riesgoAseguradoId';

/**
 * Texto para un `<option>`: el navegador colapsa ahí los espacios repetidos y no admite
 * `white-space`, así que cada espacio que sigue a otro se muestra como espacio no separable. Es solo
 * visual: lo que se envía es el id.
 */
export function conEspaciosVisibles(texto: string): string {
  return texto.replace(/ (?= )/g, '\u00a0');
}

/** Riesgos que coinciden con lo escrito: el código empieza por el texto, o la etiqueta lo contiene. */
export function filtrarRiesgos(riesgos: readonly OpcionSireci[], texto: string): OpcionSireci[] {
  const buscado = normalizarParaBusqueda(texto);
  if (!buscado) {
    return [];
  }
  return riesgos.filter(
    (r) => String(r.codigo).startsWith(buscado) || normalizarParaBusqueda(r.etiqueta).includes(buscado),
  );
}

function aOpcion(id: number, etiqueta: string): OpcionBusqueda {
  return { id, texto: etiqueta };
}

/** Número como lo guarda el backend: sin espacios sobrantes y en mayúsculas. */
function normalizarNumero(numero: string): string {
  return numero.trim().replace(/\s+/g, ' ').toUpperCase();
}

/**
 * Pólizas (garantías) del contrato (`/api/contratos/{id}/polizas`). Se guardan aparte del
 * formulario principal, al momento, en cualquier estado salvo anulado. Número único por contrato,
 * aseguradora del catálogo ASEGURADORA y vigencia opcional. Son opcionales: muchos contratos no
 * llevan póliza. El tipo de garantía y los riesgos asegurados (listas del SIRECI, `GarantiaService`)
 * también son opcionales; las listas se piden al abrir el formulario y se muestran tal como llegan.
 */
@Component({
  selector: 'app-seccion-polizas',
  imports: [ReactiveFormsModule, BotonObservacionesComponent, SelectorBusquedaComponent],
  templateUrl: './seccion-polizas.component.html',
  styleUrl: './seccion-polizas.component.scss',
})
export class SeccionPolizasComponent {
  readonly contratoId = input.required<number>();
  /** Ítems del catálogo ASEGURADORA (activos e inactivos). */
  readonly aseguradoras = input<CatalogoItem[]>([]);
  readonly editable = input(true);
  /** Convenio o contrato interadministrativo: el F5.4 reporta una sola póliza. */
  readonly reporteF54 = input(false);
  readonly polizas = model.required<Poliza[]>();

  private readonly servicio = inject(ContratoService);
  private readonly garantias = inject(GarantiaService);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly formatearFecha = formatearFecha;
  protected readonly limites = LIMITES_POLIZA;
  protected readonly hoy = hoyIso();

  protected readonly formulario = new FormGroup({
    numero: new FormControl('', {
      nonNullable: true,
      validators: [
        textoRecortado({ obligatorio: true, max: LIMITES_POLIZA.numero }),
        (c: AbstractControl<string>) => this.validarRepetido(c),
      ],
    }),
    aseguradoraId: new FormControl<number | null>(null, Validators.required),
    vigenciaHasta: new FormControl('', { nonNullable: true }),
    tipoGarantiaId: new FormControl<number | null>(null),
    riesgoAsegurado: new FormControl<OpcionBusqueda | null>(null),
  });

  /** Listas del SIRECI; null mientras no han llegado. */
  protected readonly tiposGarantia = signal<OpcionSireci[] | null>(null);
  private readonly riesgos = signal<OpcionSireci[] | null>(null);
  protected readonly cargandoListas = signal(false);
  protected readonly errorListas = signal<string | null>(null);
  /** Error 400 del backend sobre el tipo de garantía o los riesgos, para mostrarlo junto al campo. */
  private readonly errorCampos = signal<ErrorRespuesta | null>(null);

  /** Búsqueda local de riesgos para `app-selector-busqueda` (todas las coincidencias). */
  protected readonly buscarRiesgo = (texto: string): Observable<OpcionBusqueda[]> =>
    of(filtrarRiesgos(this.riesgos() ?? [], texto).map((r) => aOpcion(r.id, r.etiqueta)));
  protected readonly conEspaciosVisibles = conEspaciosVisibles;

  /** null: cerrado; 0: registrando; id: corrigiendo esa póliza. */
  protected readonly editando = signal<number | null>(null);
  protected readonly guardando = signal(false);
  protected readonly intento = signal(false);
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly porBorrar = signal<Poliza | null>(null);
  protected readonly borrando = signal(false);
  protected readonly errorBorrar = signal<string | null>(null);

  /** Aseguradoras que se pueden elegir: las activas más la de la póliza que se corrige. */
  protected readonly opciones = computed(() => {
    const actual = this.polizas().find((p) => p.id === this.editando())?.aseguradoraId ?? null;
    return this.aseguradoras()
      .filter((a) => a.activo || a.id === actual)
      .map((a) => ({ id: a.id, etiqueta: a.etiqueta + (a.activo ? '' : ' (inactiva)') }));
  });

  private readonly modalBorrar = viewChild<ElementRef<HTMLElement>>('modalBorrar');
  private modal?: Modal;
  /** Evento que cierra la animación en curso del modal (abriendo o cerrando), o null si está quieto. */
  private finAnimacion: 'shown.bs.modal' | 'hidden.bs.modal' | null = null;

  constructor() {
    // Un error del backend sobre un campo deja de valer cuando el usuario lo cambia.
    this.formulario.controls.tipoGarantiaId.valueChanges.subscribe(() => this.quitarErrorCampo('tipoGarantiaId'));
    this.formulario.controls.riesgoAsegurado.valueChanges.subscribe(() => this.quitarErrorCampo('riesgoAseguradoId'));
    // Bootstrap falla si el modal se descarta a mitad de una animación: en ese caso, al terminarla.
    inject(DestroyRef).onDestroy(() => {
      const elemento = this.modalBorrar()?.nativeElement;
      if (this.modal && elemento && this.finAnimacion) {
        elemento.addEventListener(this.finAnimacion, () => this.modal?.dispose(), { once: true });
      } else {
        this.modal?.dispose();
      }
    });
  }

  /** ¿La vigencia ya pasó? Se dice con texto, no solo con color. */
  protected vencida(p: Poliza): boolean {
    return !!p.vigenciaHasta && p.vigenciaHasta < this.hoy;
  }

  // ------------------------------------------------------------------ formulario

  protected agregar(): void {
    this.formulario.reset({
      numero: '',
      aseguradoraId: null,
      vigenciaHasta: '',
      tipoGarantiaId: null,
      riesgoAsegurado: null,
    });
    this.abrirFormulario(0);
  }

  protected editar(p: Poliza): void {
    // Las pólizas anteriores a estos campos pueden no traerlos: se toman como vacíos.
    const riesgoId = p.riesgoAseguradoId ?? null;
    this.formulario.reset({
      numero: p.numero,
      aseguradoraId: p.aseguradoraId,
      vigenciaHasta: p.vigenciaHasta ?? '',
      tipoGarantiaId: p.tipoGarantiaId ?? null,
      // La etiqueta viene en la póliza: no hace falta esperar la lista para mostrarla.
      riesgoAsegurado: riesgoId === null ? null : aOpcion(riesgoId, p.riesgoAseguradoEtiqueta ?? `Id ${riesgoId}`),
    });
    this.abrirFormulario(p.id);
  }

  protected dejarRiesgoSinEspecificar(): void {
    this.formulario.controls.riesgoAsegurado.setValue(null);
  }

  /** Pide las listas del SIRECI (el servicio las guarda; la segunda vez no hay petición). */
  protected cargarListas(): void {
    if (this.tiposGarantia() && this.riesgos()) {
      this.habilitarCamposSireci(true);
      return;
    }
    this.cargandoListas.set(true);
    this.errorListas.set(null);
    this.habilitarCamposSireci(false);
    forkJoin({
      tipos: this.garantias.tiposGarantia(),
      riesgos: this.garantias.riesgosAsegurados(),
    }).subscribe({
      next: ({ tipos, riesgos }) => {
        this.tiposGarantia.set(tipos);
        this.riesgos.set(riesgos);
        this.cargandoListas.set(false);
        this.habilitarCamposSireci(true);
      },
      error: (error: unknown) => {
        this.cargandoListas.set(false);
        this.errorListas.set(aErrorRespuesta(error).mensaje);
      },
    });
  }

  protected cancelar(): void {
    this.editando.set(null);
  }

  /** Dentro del formulario del contrato, Enter no debe guardar el contrato. */
  protected evitarEnvio(evento: Event): void {
    evento.preventDefault();
  }

  protected mensajeError(campo: CampoPoliza): string | null {
    if (campo === 'tipoGarantiaId' || campo === 'riesgoAsegurado') {
      const error = this.errorCampos();
      return error ? mensajeDeCampo(error, campo === 'tipoGarantiaId' ? 'tipoGarantiaId' : 'riesgoAseguradoId') : null;
    }
    const c = this.formulario.controls[campo];
    if (!c.errors || !(this.intento() || c.touched)) {
      return null;
    }
    const e = c.errors;
    switch (campo) {
      case 'numero':
        if (e['required']) return 'Escriba el número de la póliza.';
        if (e['repetido']) return `El contrato ya tiene la póliza ${normalizarNumero(c.value as string)}.`;
        return `Admite máximo ${LIMITES_POLIZA.numero} caracteres.`;
      case 'aseguradoraId':
        return 'Elija la aseguradora.';
      default:
        return 'Escriba una fecha válida.';
    }
  }

  protected guardar(): void {
    this.intento.set(true);
    this.errorServidor.set(null);
    this.errorCampos.set(null);
    const id = this.editando();
    if (this.formulario.invalid || id === null || this.guardando()) {
      this.formulario.markAllAsTouched();
      return;
    }
    const v = this.formulario.getRawValue();
    const peticion: PolizaPeticion = {
      numero: v.numero.trim(),
      aseguradoraId: v.aseguradoraId!,
      vigenciaHasta: v.vigenciaHasta || null,
      // Formulario completo: se reenvían también los valores que no cambiaron.
      tipoGarantiaId: v.tipoGarantiaId ?? null,
      riesgoAseguradoId: v.riesgoAsegurado?.id ?? null,
    };
    this.guardando.set(true);
    const solicitud =
      id === 0
        ? this.servicio.crearPoliza(this.contratoId(), peticion)
        : this.servicio.actualizarPoliza(this.contratoId(), id, peticion);
    solicitud.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.editando.set(null);
        this.polizas.update((lista) =>
          id === 0 ? [...lista, guardada] : lista.map((p) => (p.id === guardada.id ? guardada : p)),
        );
        this.notificaciones.exito(
          id === 0 ? 'Póliza registrada' : 'Póliza corregida',
          `Póliza ${guardada.numero} de ${guardada.aseguradoraNombre}.`,
        );
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        const deCampo =
          !!mensajeDeCampo(respuesta, 'tipoGarantiaId') || !!mensajeDeCampo(respuesta, 'riesgoAseguradoId');
        // Los errores de las listas del SIRECI van junto al campo; los demás, debajo del formulario.
        if (deCampo) {
          this.errorCampos.set(respuesta);
        } else {
          this.errorServidor.set(respuesta.mensaje);
        }
      },
    });
  }

  private abrirFormulario(id: number): void {
    this.intento.set(false);
    this.errorServidor.set(null);
    this.errorCampos.set(null);
    this.editando.set(id);
    this.cargarListas();
    // El reset validó el número antes de saber qué póliza se corrige (la daría por repetida).
    this.formulario.controls.numero.updateValueAndValidity();
  }

  private habilitarCamposSireci(habilitar: boolean): void {
    for (const control of [this.formulario.controls.tipoGarantiaId, this.formulario.controls.riesgoAsegurado]) {
      if (habilitar) {
        control.enable({ emitEvent: false });
      } else {
        control.disable({ emitEvent: false });
      }
    }
  }

  private quitarErrorCampo(campo: CampoSireci): void {
    const error = this.errorCampos();
    if (!error?.errores?.[campo]) {
      return;
    }
    const errores = { ...error.errores };
    delete errores[campo];
    this.errorCampos.set(Object.keys(errores).length ? { ...error, errores } : null);
  }

  /** Número ya registrado en otra póliza del contrato (el backend responde 409). */
  private validarRepetido(c: AbstractControl<string>): ValidationErrors | null {
    const numero = normalizarNumero(c.value ?? '');
    if (!numero) {
      return null;
    }
    const repetido = this.polizas().some((p) => p.id !== this.editando() && normalizarNumero(p.numero) === numero);
    return repetido ? { repetido: true } : null;
  }

  // ------------------------------------------------------------------ borrar

  protected abrirBorrar(p: Poliza): void {
    this.porBorrar.set(p);
    this.errorBorrar.set(null);
    const elemento = this.modalBorrar()?.nativeElement;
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

  protected borrar(): void {
    const p = this.porBorrar();
    if (!p || this.borrando()) {
      return;
    }
    this.borrando.set(true);
    this.servicio.eliminarPoliza(this.contratoId(), p.id).subscribe({
      next: () => {
        this.borrando.set(false);
        this.modal?.hide();
        if (this.editando() === p.id) {
          this.editando.set(null);
        }
        this.polizas.update((lista) => lista.filter((x) => x.id !== p.id));
        this.notificaciones.exito('Póliza borrada', `Se borró la póliza ${p.numero} del contrato.`);
      },
      error: (error: unknown) => {
        this.borrando.set(false);
        this.errorBorrar.set(aErrorRespuesta(error).mensaje);
      },
    });
  }
}
