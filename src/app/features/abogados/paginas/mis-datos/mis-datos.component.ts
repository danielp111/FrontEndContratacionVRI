import { Component, ElementRef, Injector, OnInit, afterNextRender, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { UsuarioActualService } from '@core/autenticacion/usuario-actual.service';
import { ErrorRespuesta, aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { formatearFecha } from '@features/maestros/ordenadores-gasto/modelos/ordenador-gasto';
import { PATRON_TELEFONO } from '@features/terceros/modelos/tercero';
import { textoONulo, textoRecortado } from '@shared/utilidades/validadores';

import { Abogado, DatosContactoPeticion, ETIQUETAS_VINCULACION, LIMITES_ABOGADO } from '../../modelos/abogado';
import { AbogadoService } from '../../servicios/abogado.service';
import { correoUnicaucaOpcional } from '../abogado-formulario/abogado-formulario.component';

type Campo = keyof DatosContactoPeticion;

/**
 * "Mis datos" (`/mis-datos`, rol ABOGADO): la ficha del abogado de la sesión. Muestra todo y deja
 * cambiar solo los datos de contacto; el resto lo actualiza el administrador.
 */
@Component({
  selector: 'app-mis-datos',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './mis-datos.component.html',
  styleUrl: './mis-datos.component.scss',
})
export class MisDatosComponent implements OnInit {
  private readonly servicio = inject(AbogadoService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly usuarioActual = inject(UsuarioActualService).usuario;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly etiquetasVinculacion = ETIQUETAS_VINCULACION;
  protected readonly formatearFecha = formatearFecha;

  protected readonly formulario = new FormGroup({
    correoInstitucional: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES_ABOGADO.correoInstitucional }), correoUnicaucaOpcional],
    }),
    telefono: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES_ABOGADO.telefono, patron: PATRON_TELEFONO })],
    }),
    tarjetaProfesional: new FormControl('', {
      nonNullable: true,
      validators: [textoRecortado({ obligatorio: false, max: LIMITES_ABOGADO.tarjetaProfesional })],
    }),
  });

  protected readonly abogado = signal<Abogado | null>(null);
  /** La cuenta no tiene datos de abogado: no hay ficha que mostrar. */
  protected readonly sinFicha = signal(false);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal<ErrorRespuesta | null>(null);
  protected readonly guardando = signal(false);
  private readonly intentos = signal(0);

  ngOnInit(): void {
    this.cargar();
  }

  protected cargar(): void {
    const id = this.usuarioActual()?.abogadoId;
    if (!id) {
      this.sinFicha.set(true);
      this.cargando.set(false);
      return;
    }
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.servicio.consultar(id).subscribe({
      next: (abogado) => {
        this.llenar(abogado);
        this.cargando.set(false);
      },
      error: (error: unknown) => {
        this.errorCarga.set(aErrorRespuesta(error));
        this.cargando.set(false);
      },
    });
  }

  protected mensajeError(campo: Campo): string | null {
    this.intentos();
    const control: AbstractControl = this.formulario.controls[campo];
    if (control.valid || !control.touched) {
      return null;
    }
    const errores = control.errors ?? {};
    if (errores['servidor']) return errores['servidor'] as string;
    if (errores['maxlength']) {
      return `Admite máximo ${(errores['maxlength'] as { requiredLength: number }).requiredLength} caracteres.`;
    }
    if (errores['email']) return 'Escriba un correo válido, por ejemplo nombre@unicauca.edu.co.';
    if (errores['dominio']) return 'El correo institucional debe ser del dominio @unicauca.edu.co.';
    if (errores['pattern']) return 'Use solo números, espacios y los signos + - ( ).';
    return null;
  }

  protected guardar(): void {
    this.formulario.markAllAsTouched();
    this.intentos.update((n) => n + 1);
    if (this.formulario.invalid) {
      this.enfocarPrimerError();
      return;
    }
    const v = this.formulario.getRawValue();
    const peticion: DatosContactoPeticion = {
      correoInstitucional: textoONulo(v.correoInstitucional)?.toLowerCase() ?? null,
      telefono: textoONulo(v.telefono),
      tarjetaProfesional: textoONulo(v.tarjetaProfesional),
    };
    this.guardando.set(true);
    this.servicio.actualizarMisDatos(peticion).subscribe({
      next: (abogado) => {
        this.guardando.set(false);
        this.llenar(abogado);
        this.notificaciones.exito('Datos actualizados', 'Se guardaron sus datos de contacto.');
      },
      error: (error: unknown) => {
        this.guardando.set(false);
        const respuesta = aErrorRespuesta(error);
        let asignado = false;
        for (const [campo, mensaje] of Object.entries(respuesta.errores ?? {})) {
          const control = this.formulario.controls[campo as Campo] as AbstractControl | undefined;
          if (control) {
            control.setErrors({ servidor: mensaje });
            asignado = true;
          }
        }
        if (asignado) {
          this.intentos.update((n) => n + 1);
          this.enfocarPrimerError();
        } else {
          this.notificaciones.error('No se pudieron guardar sus datos', respuesta.mensaje);
        }
      },
    });
  }

  private llenar(abogado: Abogado): void {
    this.abogado.set(abogado);
    this.formulario.reset({
      correoInstitucional: abogado.correoInstitucional ?? '',
      telefono: abogado.telefono ?? '',
      tarjetaProfesional: abogado.tarjetaProfesional ?? '',
    });
  }

  private enfocarPrimerError(): void {
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus(),
      { injector: this.injector },
    );
  }
}
