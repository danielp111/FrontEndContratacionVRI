import { TestBed } from '@angular/core/testing';

import { environment } from '@env/environment';

import { GoogleOidcService, ReclamosGoogle, leerReclamos } from './google-oidc.service';
import { jwtDePrueba } from './google-oidc.testing';

const CLIENTE = 'cliente-de-prueba.apps.googleusercontent.com';
const AHORA = Date.UTC(2026, 10, 29, 12, 0, 0);

describe('GoogleOidcService', () => {
  let servicio: GoogleOidcService;
  let clienteOriginal: string;

  /** Simula ir a Google y volver: devuelve state y nonce de la solicitud. */
  function solicitar(volver = '/catalogos/rubros'): { state: string; nonce: string } {
    const url = new URL(servicio.construirUrl(volver));
    return { state: url.searchParams.get('state')!, nonce: url.searchParams.get('nonce')! };
  }

  function retorno(state: string, reclamos: Partial<ReclamosGoogle>): string {
    return `#state=${encodeURIComponent(state)}&id_token=${jwtDePrueba(reclamos)}`;
  }

  function reclamosValidos(nonce: string, cambios: Partial<ReclamosGoogle> = {}): Partial<ReclamosGoogle> {
    return {
      iss: 'https://accounts.google.com',
      aud: CLIENTE,
      exp: AHORA / 1000 + 3600,
      nonce,
      email: 'Ana.Perez@unicauca.edu.co',
      email_verified: true,
      hd: 'unicauca.edu.co',
      name: 'Ana Pérez',
      ...cambios,
    };
  }

  beforeEach(() => {
    clienteOriginal = environment.google.clientId;
    environment.google.clientId = CLIENTE;
    sessionStorage.clear();
    servicio = TestBed.inject(GoogleOidcService);
  });

  afterEach(() => {
    environment.google.clientId = clienteOriginal;
    sessionStorage.clear();
  });

  it('arma la URL de OpenID Connect con dominio, state y nonce aleatorios', () => {
    const url = new URL(servicio.construirUrl());
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('client_id')).toBe(CLIENTE);
    expect(url.searchParams.get('response_type')).toBe('id_token');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('hd')).toBe('unicauca.edu.co');
    expect(url.searchParams.get('redirect_uri')).toBe(`${window.location.origin}/login`);
    expect(url.searchParams.get('state')!.length).toBeGreaterThanOrEqual(40);
    expect(url.searchParams.get('nonce')).not.toBe(url.searchParams.get('state'));
  });

  it('sin respuesta de Google en la URL devuelve null', () => {
    expect(servicio.procesarRetorno('')).toBeNull();
    expect(servicio.procesarRetorno('#seccion')).toBeNull();
  });

  it('acepta un token válido de la universidad y conserva la ruta de regreso', () => {
    const { state, nonce } = solicitar('/catalogos/rubros');
    const resultado = servicio.procesarRetorno(retorno(state, reclamosValidos(nonce)), AHORA);
    expect(resultado).toMatchObject({ tipo: 'exito', volver: '/catalogos/rubros' });
    expect(resultado?.tipo === 'exito' && resultado.reclamos.name).toBe('Ana Pérez');
  });

  it('rechaza una cuenta de otro dominio aunque el correo diga unicauca', () => {
    let s = solicitar();
    expect(
      servicio.procesarRetorno(retorno(s.state, reclamosValidos(s.nonce, { email: 'ana@gmail.com', hd: undefined })), AHORA),
    ).toMatchObject({ tipo: 'error', motivo: 'dominio', correo: 'ana@gmail.com' });

    s = solicitar();
    expect(
      servicio.procesarRetorno(retorno(s.state, reclamosValidos(s.nonce, { hd: 'otra.edu.co' })), AHORA),
    ).toMatchObject({ tipo: 'error', motivo: 'dominio' });
  });

  it('rechaza state o nonce distintos, otro cliente, otro emisor y tokens vencidos', () => {
    const casos: [string, (s: { state: string; nonce: string }) => string][] = [
      ['state', (s) => retorno('otro-state', reclamosValidos(s.nonce))],
      ['nonce', (s) => retorno(s.state, reclamosValidos('otro-nonce'))],
      ['cliente', (s) => retorno(s.state, reclamosValidos(s.nonce, { aud: 'otro-cliente' }))],
      ['emisor', (s) => retorno(s.state, reclamosValidos(s.nonce, { iss: 'https://evil.example' }))],
      ['vencido', (s) => retorno(s.state, reclamosValidos(s.nonce, { exp: AHORA / 1000 - 1 }))],
    ];
    for (const [caso, fragmento] of casos) {
      const resultado = servicio.procesarRetorno(fragmento(solicitar()), AHORA);
      expect(resultado, caso).toMatchObject({ tipo: 'error', motivo: 'respuesta-invalida' });
    }
  });

  it('una respuesta solo se puede usar una vez', () => {
    const { state, nonce } = solicitar();
    const fragmento = retorno(state, reclamosValidos(nonce));
    expect(servicio.procesarRetorno(fragmento, AHORA)?.tipo).toBe('exito');
    expect(servicio.procesarRetorno(fragmento, AHORA)).toMatchObject({ motivo: 'respuesta-invalida' });
  });

  it('distingue la cancelación del usuario y exige correo verificado', () => {
    let s = solicitar();
    expect(servicio.procesarRetorno(`#state=${s.state}&error=access_denied`, AHORA)).toMatchObject({
      motivo: 'cancelado',
    });
    s = solicitar();
    expect(
      servicio.procesarRetorno(retorno(s.state, reclamosValidos(s.nonce, { email_verified: false })), AHORA),
    ).toMatchObject({ motivo: 'correo-no-verificado' });
  });

  it('lee reclamos con tildes y descarta tokens mal formados', () => {
    expect(leerReclamos(jwtDePrueba({ name: 'José Muñoz' }))?.name).toBe('José Muñoz');
    expect(leerReclamos('no-es-un-jwt')).toBeNull();
    expect(leerReclamos('a.%%%.c')).toBeNull();
  });
});
