import { DatePipe } from '@angular/common';
import { Component, ElementRef, OnInit, computed, inject, input, signal, viewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { ErrorRespuesta, aErrorRespuesta, mensajeDeCampo } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';

import { Dependencia, NOMBRE_DEPENDENCIA_MAX } from '../../modelos/dependencia';
import { DependenciaService } from '../../servicios/dependencia.service';

/** Crear (`/catalogos/dependencias/nueva`) o editar (`/catalogos/dependencias/:id/editar`). */
@Component({
  selector: 'app-dependencia-formulario',
  imports: [ReactiveFormsModule, RouterLink, DatePipe],
  templateUrl: './dependencia-formulario.component.html',
  styleUrl: './dependencia-formulario.component.scss',
})
export class DependenciaFormularioComponent implements OnInit {
  /** Parámetro `:id` de la ruta; no viene al crear. */
  readonly id = input<string>();

  private readonly servicio = inject(DependenciaService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly router = inject(Router);

  protected readonly maximo = NOMBRE_DEPENDENCIA_MAX;
  protected readonly nombre = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(/\S/), Validators.maxLength(NOMBRE_DEPENDENCIA_MAX)],
  });

  protected readonly esEdicion = computed(() => this.id() !== undefined);
  protected readonly dependencia = signal<Dependencia | null>(null);
  protected readonly cargando = signal(false);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  /** Mensaje del backend para el campo (nombre repetido o inválido). */
  protected readonly errorServidor = signal<string | null>(null);
  protected readonly largo = signal(0);

  private readonly campoNombre = viewChild<ElementRef<HTMLInputElement>>('campoNombre');

  ngOnInit(): void {
    this.nombre.valueChanges.subscribe((valor) => {
      this.largo.set(valor.length);
      // Al escribir, el error del servidor deja de aplicar hasta el próximo envío.
      if (this.errorServidor()) {
        this.errorServidor.set(null);
      }
    });

    const id = this.idNumerico();
    if (id !== null) {
      this.cargarDependencia(id);
    } else if (this.esEdicion()) {
      this.errorCarga.set({
        codigoError: '',
        codigoHttp: 404,
        mensaje: 'La dirección no corresponde a una dependencia. Vuelva al listado y elíjala de nuevo.',
      });
    }
  }

  protected cargarDependencia(id: number): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.consultar(id).subscribe({
      next: (dependencia) => {
        this.dependencia.set(dependencia);
        this.nombre.setValue(dependencia.nombre);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected reintentarCarga(): void {
    const id = this.idNumerico();
    if (id !== null) {
      this.cargarDependencia(id);
    }
  }

  protected mensajeError(): string | null {
    if (this.errorServidor()) {
      return this.errorServidor();
    }
    if (!this.nombre.touched || this.nombre.valid) {
      return null;
    }
    if (this.nombre.hasError('maxlength')) {
      return `El nombre admite máximo ${this.maximo} caracteres. Acórtelo para continuar.`;
    }
    return 'Escriba el nombre de la dependencia.';
  }

  protected guardar(): void {
    this.nombre.markAsTouched();
    if (this.nombre.invalid) {
      this.campoNombre()?.nativeElement.focus();
      return;
    }

    const peticion = { nombre: this.nombre.value.trim() };
    const id = this.idNumerico();
    const solicitud = id === null ? this.servicio.crear(peticion) : this.servicio.actualizar(id, peticion);

    this.guardando.set(true);
    this.errorServidor.set(null);
    solicitud.subscribe({
      next: (guardada) => {
        this.guardando.set(false);
        this.notificaciones.exito(
          id === null ? 'Dependencia creada' : 'Cambios guardados',
          id === null
            ? `Se creó la dependencia ${guardada.nombre}.`
            : `Se actualizó la dependencia ${guardada.nombre}.`,
        );
        void this.router.navigate(['/catalogos/dependencias']);
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        const delCampo = mensajeDeCampo(respuesta, 'nombre', true);
        if (delCampo) {
          this.errorServidor.set(delCampo);
          this.campoNombre()?.nativeElement.focus();
        } else {
          this.notificaciones.error('No se pudo guardar la dependencia', respuesta.mensaje);
        }
      },
    });
  }

  private idNumerico(): number | null {
    const valor = Number(this.id());
    return Number.isInteger(valor) && valor > 0 ? valor : null;
  }
}
