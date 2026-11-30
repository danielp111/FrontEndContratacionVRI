import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '@core/autenticacion/auth.service';
import { GoogleOidcService, MotivoRechazo, ReclamosGoogle } from '@core/autenticacion/google-oidc.service';
import { ENLACES_INSTITUCIONALES } from '@core/configuracion/aplicacion';
import { rutaDeRegreso } from '@core/guardias/sesion.guard';
import { aErrorRespuesta } from '@core/modelos/error-respuesta';
import { NotificacionService } from '@core/notificaciones/notificacion.service';
import { environment } from '@env/environment';

import { LoginCarruselComponent } from './carrusel/login-carrusel.component';

/** Aviso que se muestra en el panel (persistente, a diferencia de las notificaciones de 5 s). */
interface Aviso {
  variante: 'seguridad' | 'info' | 'advertencia';
  titulo: string;
  texto: string;
}

const ICONOS: Readonly<Record<Aviso['variante'], string>> = {
  seguridad: 'lock',
  info: 'info',
  advertencia: 'warning',
};

/**
 * Inicio de sesión con la cuenta institucional de Google. No hay usuario ni contraseña: Google
 * confirma la identidad y el backend decide si la cuenta tiene acceso (la crea un ADMIN).
 *
 * Flujo: el botón lleva a Google (OpenID Connect); Google vuelve a /login con el ID token en el
 * fragmento; se comprueba (dominio @unicauca.edu.co incluido) y se pregunta al backend quién es
 * (GET /api/auth/yo con el token); con la sesión guardada, se va a /inicio o a la ruta pedida.
 */
@Component({
  selector: 'app-login',
  imports: [LoginCarruselComponent],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss',
})
export class LoginComponent implements OnInit {
  private readonly google = inject(GoogleOidcService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  private readonly notificaciones = inject(NotificacionService);

  protected readonly dominio = environment.google.dominio;
  protected readonly politicaDatos = ENLACES_INSTITUCIONALES.politicaProteccionDatos;
  protected readonly soporte = ENLACES_INSTITUCIONALES.soporteTecnico;
  protected readonly iconos = ICONOS;

  /** Esperando la respuesta del backend después de volver de Google. */
  protected readonly verificando = signal(false);
  /** Saliendo hacia Google: el botón queda deshabilitado para no repetir el clic. */
  protected readonly redirigiendo = signal(false);
  protected readonly aviso = signal<Aviso | null>(null);
  protected readonly logoDisponible = signal(true);

  ngOnInit(): void {
    const resultado = this.google.procesarRetorno(window.location.hash);
    if (!resultado) {
      return;
    }
    // El token no debe quedar en la barra de direcciones ni en el historial.
    history.replaceState(history.state, '', '/login');

    if (resultado.tipo === 'error') {
      this.aviso.set(this.avisoDeRechazo(resultado.motivo, resultado.correo));
      return;
    }
    this.validarConBackend(resultado.idToken, resultado.reclamos, resultado.volver);
  }

  protected iniciarConGoogle(): void {
    if (!this.google.configurado) {
      this.aviso.set({
        variante: 'advertencia',
        titulo: 'El inicio de sesión con Google aún no está configurado',
        texto:
          'Falta el client ID de Google en environment.ts. Comuníquese con el equipo de desarrollo del sistema.',
      });
      return;
    }
    this.aviso.set(null);
    this.redirigiendo.set(true);
    this.google.iniciar(rutaDeRegreso(this.ruta.snapshot.queryParamMap.get('volver')));
  }

  protected pedirAyuda(): void {
    this.notificaciones.info(
      'Soporte técnico',
      'Comuníquese con la Vicerrectoría de Investigaciones. El canal de soporte del sistema está por confirmar.',
    );
  }

  private validarConBackend(idToken: string, reclamos: ReclamosGoogle, volver: string): void {
    this.verificando.set(true);
    this.auth.iniciarConGoogle(idToken, reclamos).subscribe({
      next: () => {
        this.verificando.set(false);
        void this.router.navigateByUrl(rutaDeRegreso(volver));
      },
      error: (error: unknown) => {
        this.verificando.set(false);
        this.aviso.set(this.avisoDeBackend(error));
      },
    });
  }

  private avisoDeRechazo(motivo: MotivoRechazo, correo?: string): Aviso {
    switch (motivo) {
      case 'dominio':
        return {
          variante: 'seguridad',
          titulo: 'Use su cuenta institucional',
          texto: `${correo ? `La cuenta ${correo} no pertenece` : 'La cuenta elegida no pertenece'} a la Universidad del Cauca. Inicie sesión con su correo @${this.dominio}.`,
        };
      case 'correo-no-verificado':
        return {
          variante: 'seguridad',
          titulo: 'No se pudo confirmar su correo',
          texto: `Google no ha verificado el correo de esta cuenta. Use su cuenta institucional @${this.dominio}.`,
        };
      case 'cancelado':
        return {
          variante: 'info',
          titulo: 'Se canceló el inicio de sesión',
          texto: 'Cuando quiera, vuelva a pulsar «Iniciar sesión con Google».',
        };
      case 'respuesta-invalida':
        return {
          variante: 'seguridad',
          titulo: 'No se pudo verificar la respuesta de Google',
          texto: 'Por seguridad se descartó. Inicie sesión de nuevo.',
        };
      default:
        return {
          variante: 'advertencia',
          titulo: 'Google no pudo completar el inicio de sesión',
          texto: 'Intente de nuevo en unos minutos.',
        };
    }
  }

  /**
   * Errores de `GET /api/auth/yo` (ManejadorErroresSeguridad del backend):
   * 403 = token válido, pero el usuario no está registrado, está inactivo o su cuenta de Google no
   * coincide con la guardada; 401 = el backend no aceptó el token (vencido, de otro cliente o dominio).
   */
  private avisoDeBackend(error: unknown): Aviso {
    const respuesta = aErrorRespuesta(error);
    const delBackend = respuesta.codigoError !== '';
    if (error instanceof HttpErrorResponse && error.status === 403) {
      return {
        variante: 'seguridad',
        titulo: 'Su cuenta no está habilitada en el sistema',
        texto: delBackend ? respuesta.mensaje : 'Comuníquese con el administrador de la VRI para que le dé acceso.',
      };
    }
    if (error instanceof HttpErrorResponse && error.status === 401) {
      return {
        variante: 'seguridad',
        titulo: 'No se pudo validar su cuenta',
        texto: delBackend ? respuesta.mensaje : 'Inicie sesión de nuevo con su cuenta institucional.',
      };
    }
    return { variante: 'advertencia', titulo: 'No se pudo iniciar sesión', texto: respuesta.mensaje };
  }
}
