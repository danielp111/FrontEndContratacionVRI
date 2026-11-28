/**
 * Texto para comparar en búsquedas: sin tildes, en minúsculas y con espacios simples,
 * igual que la collation de la base (utf8mb4_0900_ai_ci): "Vicerrectoría" ≈ "VICERRECTORIA".
 */
export function normalizarParaBusqueda(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
