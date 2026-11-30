import { ReclamosGoogle } from './google-oidc.service';

/**
 * Solo para pruebas: arma un JWT con los reclamos dados y una firma falsa. El frontend no verifica
 * la firma (lo hace el backend con las llaves de Google), así que basta para probar el flujo.
 */
export function jwtDePrueba(reclamos: Partial<ReclamosGoogle>): string {
  const base64url = (texto: string) =>
    btoa(String.fromCharCode(...new TextEncoder().encode(texto)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  return [base64url('{"alg":"RS256"}'), base64url(JSON.stringify(reclamos)), 'firma'].join('.');
}
