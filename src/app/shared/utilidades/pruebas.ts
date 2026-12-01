import { HttpRequest } from '@angular/common/http';
import { HttpTestingController, TestRequest } from '@angular/common/http/testing';

/**
 * Solo para pruebas. Espera a que llegue una petición que sale después de una espera (búsquedas con
 * debounce), en lugar de dormir un tiempo fijo que puede no alcanzar si la máquina está cargada.
 * Falla si no llega en `limiteMs`.
 */
export async function esperarPeticion(
  http: HttpTestingController,
  predicado: (peticion: HttpRequest<unknown>) => boolean,
  limiteMs = 3000,
): Promise<TestRequest> {
  const inicio = Date.now();
  while (Date.now() - inicio < limiteMs) {
    const encontradas = http.match(predicado);
    if (encontradas.length > 0) {
      return encontradas[0];
    }
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`No llegó la petición esperada en ${limiteMs} ms`);
}
