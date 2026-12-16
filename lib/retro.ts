/** Valida la respuesta de `revisarCodigo` antes de mostrarla o guardarla. */
export interface Problema {
  linea: number;
  explicacion: string;
}
export interface Retro {
  correcto: boolean;
  puntaje: number;
  resumen: string;
  aciertos: string[];
  problemas: Problema[];
  pista: string;
}

/** Respuesta fija cuando el estudiante envía la plantilla sin cambios (no pasa por Bedrock). */
export const RETRO_SIN_CAMBIOS: Retro = {
  correcto: false,
  puntaje: 0,
  resumen: "Todavía no has escrito nada: completa la plantilla y vuelve a enviarlo.",
  aciertos: [],
  problemas: [],
  pista: "Lee otra vez el enunciado y escribe el primer paso; con eso ya te puedo dar una pista.",
};

// Pareja de cada comilla de apertura. Las rectas (" y ') abren y cierran a la vez.
const PAR: Record<string, string> = { '"': '"', "'": "'", "«": "»", "“": "”", "‘": "’" };
const cuenta = (t: string, c: string) => t.split(c).length - 1;

/** ¿La comilla c, en un extremo del texto, quedó sin pareja? */
function suelta(t: string, c: string): boolean {
  if (c === '"' || c === "'") return cuenta(t, c) % 2 === 1;
  const abre = PAR[c] ? c : Object.keys(PAR).find((k) => PAR[k] === c);
  if (!abre) return false;
  return cuenta(t, abre) !== cuenta(t, PAR[abre]);
}

/**
 * Quita los espacios del principio y del final y las comillas sueltas en los extremos (el modelo a veces cierra la
 * pista con una comilla que nunca abrió). Las comillas emparejadas dentro del texto no se tocan; si un par envuelve
 * el texto entero, también se quita.
 */
export function limpiarTexto(x: unknown): string {
  let t = String(x ?? "").trim();
  for (let i = 0; i < 6 && t; i++) {
    const a = t[0];
    const z = t[t.length - 1];
    const envuelve = t.length >= 2 && PAR[a] === z && cuenta(t, a) + (a === z ? 0 : cuenta(t, z)) === 2;
    if (envuelve) t = t.slice(1, -1).trim();
    else if (z in PAR || Object.values(PAR).includes(z) ? suelta(t, z) : false) t = t.slice(0, -1).trimEnd();
    else if (a in PAR || Object.values(PAR).includes(a) ? suelta(t, a) : false) t = t.slice(1).trimStart();
    else break;
  }
  return t;
}

export type Resultado = { ok: true; retro: Retro } | { ok: false; error: string };

export function leerResultado(crudo: unknown): Resultado {
  let d: unknown = crudo;
  if (typeof d === "string") {
    try {
      d = JSON.parse(d);
    } catch {
      return { ok: false, error: "Respuesta ilegible del tutor." };
    }
  }
  const o = (d ?? {}) as Record<string, unknown>;
  if (typeof o.error === "string") return { ok: false, error: o.error };
  const r = o.retro as Record<string, unknown> | undefined;
  if (!r || typeof r.correcto !== "boolean" || typeof r.resumen !== "string") {
    return { ok: false, error: "El tutor devolvió una revisión incompleta." };
  }
  const lista = (x: unknown) => (Array.isArray(x) ? x : []);
  return {
    ok: true,
    retro: {
      correcto: r.correcto,
      puntaje: Math.max(0, Math.min(100, Math.round(Number(r.puntaje) || 0))),
      resumen: limpiarTexto(r.resumen),
      aciertos: lista(r.aciertos).map(limpiarTexto).filter(Boolean).slice(0, 4),
      problemas: lista(r.problemas)
        .map((p) => p as Record<string, unknown>)
        .map((p) => ({ linea: Math.max(0, Number(p.linea) || 0), explicacion: limpiarTexto(p.explicacion) }))
        .filter((p) => p.explicacion)
        .slice(0, 5),
      pista: limpiarTexto(r.pista),
    },
  };
}

/**
 * Rúbrica del puntaje y cortes del título, EN UN SOLO SITIO (propuesta del 16-12, la decide Julián). El prompt
 * (lib/prompt.ts) la copia tal cual al modelo, y el título de la retro sale de los mismos cortes, así que no pueden
 * desalinearse. De mayor a menor; 90-100 queda para lo resuelto (correcto = true), que lleva su propio título.
 */
export const RUBRICA: { desde: number; titulo: string; criterio: string }[] = [
  { desde: 70, titulo: "🔧 Casi", criterio: "funciona en lo principal y falla un caso límite, un criterio menor o el formato de la salida" },
  { desde: 50, titulo: "🔧 Casi", criterio: "la lógica está bien pero un solo error impide que funcione (un error de sintaxis aislado, una excepción en una línea) o falta un criterio entero" },
  { desde: 25, titulo: "Vas avanzando", criterio: "tiene parte del enfoque, pero la lógica central falla con entradas normales o faltan varios criterios" },
  { desde: 0, titulo: "Por empezar", criterio: "no aborda el problema todavía o el enfoque no lleva a la solución" },
];

/** Cortes del título cuando aún no está resuelto, de mayor a menor. Salen de RUBRICA: cámbialos allí. */
export const TITULOS_POR_PUNTAJE: { desde: number; titulo: string }[] = RUBRICA.map(({ desde, titulo }) => ({ desde, titulo }));

export const tituloRetro = (r: Pick<Retro, "correcto" | "puntaje">) =>
  r.correcto ? "✅ ¡Resuelto!" : (TITULOS_POR_PUNTAJE.find((t) => r.puntaje >= t.desde)?.titulo ?? "Por empezar");
