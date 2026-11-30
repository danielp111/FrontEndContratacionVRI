import { Injectable } from '@angular/core';

import { environment } from '@env/environment';

const AUTORIZACION_GOOGLE = 'https://accounts.google.com/o/oauth2/v2/auth';
const EMISORES_GOOGLE = ['https://accounts.google.com', 'accounts.google.com'];
const CLAVE_SOLICITUD = 'vri.google.solicitud';

/** Lo que se guarda antes de ir a Google, para comprobar la respuesta al volver. */
interface SolicitudPendiente {
  state: string;
  nonce: string;
  /** Ruta a la que se vuelve después de iniciar sesión. */
  volver: string;
}

/** Datos del ID token de Google que usa el frontend (el backend vuelve a validarlo todo). */
export interface ReclamosGoogle {
  iss: string;
  aud: string;
  exp: number;
  nonce?: string;
  email?: string;
  email_verified?: boolean;
  hd?: string;
  name?: string;
  picture?: string;
}

export type ResultadoGoogle =
  | { tipo: 'exito'; idToken: string; reclamos: ReclamosGoogle; volver: string }
  | { tipo: 'error'; motivo: MotivoRechazo; correo?: string; volver: string };

export type MotivoRechazo =
  /** El usuario cerró o canceló la ventana de Google. */
  | 'cancelado'
  /** La cuenta no es del dominio de la universidad. */
  | 'dominio'
  /** El correo no está verificado por Google. */
  | 'correo-no-verificado'
  /** La respuesta no corresponde a la solicitud (state o nonce distintos, token vencido o de otro cliente). */
  | 'respuesta-invalida'
  /** Google devolvió otro error. */
  | 'error-google';

/**
 * Inicio de sesión con Google por OpenID Connect (flujo implícito con `response_type=id_token`).
 *
 * Se usa en lugar del botón de Google Identity Services porque GIS solo entrega el ID token desde su
 * propio botón; así el botón conserva el estilo primario del sistema de diseño.
 *
 * Seguridad: `state` contra CSRF y `nonce` contra reutilización del token, ambos aleatorios y
 * guardados en sessionStorage. El parámetro `hd` limita el selector de cuentas al dominio, pero no es
 * una garantía: el dominio se comprueba en el token (`hd` y correo) y el backend lo valida de nuevo.
 */
@Injectable({ providedIn: 'root' })
export class GoogleOidcService {
  /** Falso si falta el client ID en environment.ts: el botón avisa en lugar de ir a Google. */
  readonly configurado = environment.google.clientId.trim() !== '';
  readonly dominio = environment.google.dominio;

  /** URI de retorno registrada en Google Cloud: la propia pantalla de login. */
  get uriRetorno(): string {
    return `${window.location.origin}/login`;
  }

  /** Arma la URL de autorización y guarda state y nonce para comprobar la respuesta. */
  construirUrl(volver = '/inicio'): string {
    const solicitud: SolicitudPendiente = { state: aleatorio(), nonce: aleatorio(), volver };
    sessionStorage.setItem(CLAVE_SOLICITUD, JSON.stringify(solicitud));

    const parametros = new URLSearchParams({
      client_id: environment.google.clientId,
      redirect_uri: this.uriRetorno,
      response_type: 'id_token',
      scope: 'openid email profile',
      state: solicitud.state,
      nonce: solicitud.nonce,
      hd: this.dominio,
      prompt: 'select_account',
    });
    return `${AUTORIZACION_GOOGLE}?${parametros.toString()}`;
  }

  /** Lleva al usuario a Google. Vuelve a /login con el token en el fragmento de la URL. */
  iniciar(volver?: string): void {
    window.location.assign(this.construirUrl(volver));
  }

  /**
   * Lee la respuesta de Google del fragmento de la URL (`#id_token=…&state=…`), o `null` si no hay
   * respuesta pendiente. Comprueba state, nonce, cliente, emisor, vencimiento y dominio.
   */
  procesarRetorno(fragmento: string, ahora = Date.now()): ResultadoGoogle | null {
    const parametros = new URLSearchParams(fragmento.replace(/^#/, ''));
    if (!parametros.has('id_token') && !parametros.has('error')) {
      return null;
    }

    const guardada = sessionStorage.getItem(CLAVE_SOLICITUD);
    sessionStorage.removeItem(CLAVE_SOLICITUD);
    const solicitud = guardada ? (JSON.parse(guardada) as SolicitudPendiente) : null;
    const volver = solicitud?.volver ?? '/inicio';

    if (!solicitud || parametros.get('state') !== solicitud.state) {
      return { tipo: 'error', motivo: 'respuesta-invalida', volver };
    }

    const error = parametros.get('error');
    if (error) {
      const cancelado = error === 'access_denied' || error === 'interaction_required';
      return { tipo: 'error', motivo: cancelado ? 'cancelado' : 'error-google', volver };
    }

    const idToken = parametros.get('id_token')!;
    const reclamos = leerReclamos(idToken);
    if (
      !reclamos ||
      reclamos.nonce !== solicitud.nonce ||
      reclamos.aud !== environment.google.clientId ||
      !EMISORES_GOOGLE.includes(reclamos.iss) ||
      reclamos.exp * 1000 <= ahora
    ) {
      return { tipo: 'error', motivo: 'respuesta-invalida', volver };
    }

    const correo = reclamos.email?.toLowerCase();
    if (!correo || reclamos.hd !== this.dominio || !correo.endsWith(`@${this.dominio}`)) {
      return { tipo: 'error', motivo: 'dominio', correo, volver };
    }
    if (reclamos.email_verified !== true) {
      return { tipo: 'error', motivo: 'correo-no-verificado', correo, volver };
    }
    return { tipo: 'exito', idToken, reclamos, volver };
  }
}

/** 32 bytes aleatorios en base64url: suficiente para state y nonce. */
function aleatorio(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return aBase64Url(bytes);
}

function aBase64Url(bytes: Uint8Array): string {
  let binario = '';
  bytes.forEach((b) => (binario += String.fromCharCode(b)));
  return btoa(binario).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Lee la parte central del JWT (sin verificar la firma: eso lo hace el backend con las llaves de
 * Google). Devuelve null si el token está mal formado.
 */
export function leerReclamos(jwt: string): ReclamosGoogle | null {
  const partes = jwt.split('.');
  if (partes.length !== 3) {
    return null;
  }
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const binario = atob(base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '='));
    const bytes = Uint8Array.from(binario, (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as ReclamosGoogle;
  } catch {
    return null;
  }
}
