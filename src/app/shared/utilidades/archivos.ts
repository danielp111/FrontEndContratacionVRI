/**
 * Entrega al navegador un archivo descargado con HttpClient (que lleva el token de la sesión, a
 * diferencia de un enlace directo) para que el usuario lo guarde con el nombre indicado.
 */
export function guardarArchivo(contenido: Blob, nombre: string): void {
  const url = URL.createObjectURL(contenido);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = nombre;
  enlace.style.display = 'none';
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  // Se libera después de que el navegador tome el archivo.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
