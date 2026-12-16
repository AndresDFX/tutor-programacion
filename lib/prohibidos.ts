/**
 * Filtro de términos prohibidos en la retroalimentación (15-12-2026). El prompt pide no dictar la solución, pero con
 * Haiku eso no es una garantía: en preview, var-02, fun-01, fun-02, lis-01 y lis-02 dieron pistas dudosas. Esto lo
 * comprueba EN EL SERVIDOR después de cada respuesta.
 *
 * Lo usa solo el servidor (app/api/revisar). No va en lib/ejercicios.ts porque ese catálogo llega al navegador, y la
 * lista de cada ejercicio es, en la práctica, la solución.
 *
 * Reglas:
 *  - Un término de código cuenta solo si el estudiante NO lo escribió ya: la pista puede hablar de lo que está en su
 *    código (input(), return si ya lo usa…).
 *  - Los términos con letras al principio y al final se buscan como palabra entera: «format» no casa con «formato».
 *  - Las frases que dictan un cambio («en lugar de», «reemplaza»…) cuentan siempre.
 * La fuente de cada lista es tests/casos-pistas.json (lo que el tutor dijo en producción y no debe repetir).
 */
import type { Retro } from "./retro";

export const PROHIBIDOS: Record<string, string[]> = {
  "var-01": ["f-string", 'f"', "f'", "round", "format", ":.2f", "float("],
  "var-02": ["//", "divmod", "división entera"],
  "cond-01": ["=="],
  "cond-02": [],
  "buc-01": ["range(1", "n + 1", "n+1", "range(n + 1)", "range(n+1)"],
  "buc-02": ["intentos += 1", "intento = int(input())", "+= 1"],
  "fun-01": ["return"],
  "fun-02": [">=", "max("],
  "lis-01": ["[:]", "list(", "copy(", ".copy", "slicing", "sorted", "rebanada"],
  "lis-02": ["set auxiliar", "append", "not in", "dict.fromkeys", "mantienen el orden de inserción"],
};

/** Frases que dictan el cambio, en cualquier ejercicio. */
export const FRASES_DICTADO = ["en lugar de", "en vez de", "reemplaza", "reemplázalo", "sustituye", "cámbialo por",
  "cambia el operador", "cambia la función", "por el de comparación"];

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patron = (t: string) => {
  const p = escapar(t.toLowerCase());
  return new RegExp((/^\w/.test(t) ? "(?<![\\p{L}\\p{N}_])" : "") + p + (/\w$/.test(t) ? "(?![\\p{L}\\p{N}_])" : ""), "u");
};

/** Los términos que este ejercicio no permite y que el estudiante no ha escrito. */
export function terminosVetados(ejercicioId: string, codigo: string): string[] {
  const cod = codigo.toLowerCase();
  const propios = (PROHIBIDOS[ejercicioId] ?? []).filter((t) => !patron(t).test(cod));
  return [...propios, ...FRASES_DICTADO];
}

const textos = (r: Retro) => [r.resumen, r.pista, ...r.problemas.map((p) => p.explicacion)];

/** Qué términos vetados aparecen en la retro (sin repetir). */
export function hallados(r: Retro, vetados: string[]): string[] {
  const todo = textos(r).join("\n").toLowerCase();
  return vetados.filter((t) => patron(t).test(todo));
}

export const PISTA_RESPALDO =
  "Prueba tu código a mano con un ejemplo pequeño del enunciado: ¿qué sale en cada paso y qué debería salir?";

/** Quita las frases que contienen un término vetado. Si la pista queda vacía, pone una genérica que no da nada. */
export function sanear(r: Retro, vetados: string[]): Retro {
  const malo = (s: string) => vetados.some((t) => patron(t).test(s.toLowerCase()));
  const limpiar = (s: string) =>
    s.split(/(?<=[.!?])\s+/u).map((f) => f.trim()).filter((f) => f && !malo(f)).join(" ").trim();
  const problemas = r.problemas
    .map((p) => ({ ...p, explicacion: limpiar(p.explicacion) || "Revisa esta línea con un ejemplo a mano." }));
  return { ...r, resumen: limpiar(r.resumen) || "Revisa los detalles de abajo.", pista: limpiar(r.pista) || PISTA_RESPALDO,
    problemas };
}

/**
 * El flujo entero, el mismo en la ruta y en scripts/probar-pistas.ts: si la retro nombra un término vetado, UN
 * reintento diciéndole qué evitar (`reintentar`); si el reintento también lo nombra (o falla), se sanea.
 */
export async function aplicarFiltro(
  r: Retro, ejercicioId: string, codigo: string, reintentar: (evitar: string[]) => Promise<Retro | null>,
): Promise<{ retro: Retro; accion: "limpia" | "reintento" | "saneada"; terminos: string[] }> {
  // Si ya está resuelto no hay solución que revelar: la mejora opcional puede nombrar lo que quiera
  if (r.correcto) return { retro: r, accion: "limpia", terminos: [] };
  const vetados = terminosVetados(ejercicioId, codigo);
  const terminos = hallados(r, vetados);
  if (!terminos.length) return { retro: r, accion: "limpia", terminos };
  let otra: Retro | null = null;
  try {
    otra = await reintentar(terminos);
  } catch {
    otra = null;
  }
  if (otra && !hallados(otra, vetados).length) return { retro: otra, accion: "reintento", terminos };
  return { retro: sanear(otra ?? r, vetados), accion: "saneada", terminos };
}
