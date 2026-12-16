/** Valida la respuesta de `revisarCodigo` antes de mostrarla o guardarla. */
export interface Problema {
  linea: number;
  explicacion: string;
}
export type Ejecucion = "ok" | "sintaxis" | "excepcion";
export interface VeredictoCriterio {
  criterio: string;
  cumple: boolean;
  nota: string;
}
export interface VeredictoCaso {
  entrada: string;
  esperada: string;
  obtenida: string;
  coincide: boolean;
}
export interface Retro {
  /** Desde el 17-12 lo calcula el servidor (calificar); en los intentos anteriores lo decidía el modelo. */
  correcto: boolean;
  puntaje: number;
  resumen: string;
  aciertos: string[];
  problemas: Problema[];
  pista: string;
  /** Veredicto del modelo (solo en las retros nuevas; las antiguas no lo tienen y se muestran igual). */
  ejecucion?: Ejecucion;
  criterios?: VeredictoCriterio[];
  casos?: VeredictoCaso[];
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
      ...veredictoGuardado(r),
    },
  };
}

/** Los campos del veredicto de una retro guardada, si los tiene (las antiguas no). */
function veredictoGuardado(r: Record<string, unknown>): Pick<Retro, "ejecucion" | "criterios" | "casos"> {
  const out: Pick<Retro, "ejecucion" | "criterios" | "casos"> = {};
  if (r.ejecucion === "ok" || r.ejecucion === "sintaxis" || r.ejecucion === "excepcion") out.ejecucion = r.ejecucion;
  if (Array.isArray(r.criterios))
    out.criterios = (r.criterios as Record<string, unknown>[]).map((c) => ({
      criterio: String(c?.criterio ?? ""), cumple: c?.cumple === true, nota: limpiarTexto(c?.nota) }));
  if (Array.isArray(r.casos))
    out.casos = (r.casos as Record<string, unknown>[]).map((c) => ({ entrada: String(c?.entrada ?? ""),
      esperada: String(c?.esperada ?? ""), obtenida: String(c?.obtenida ?? ""), coincide: c?.coincide === true }));
  return out;
}

/**
 * Rúbrica del puntaje y cortes del título, EN UN SOLO SITIO. De mayor a menor; 100 es solo lo resuelto
 * (correcto = true), que lleva su propio título.
 *
 * Desde el 17-12 el modelo ya no decide `correcto` ni `puntaje`: devuelve un veredicto (si el programa se ejecutaría,
 * cada criterio cumplido o no y lo que saldría en cada caso de prueba) y el servidor calcula con `puntuar()`:
 *  - correcto = se ejecuta («ok») y TODOS los criterios y TODOS los casos se cumplen → 100.
 *  - Se ejecuta pero algo falla: puntaje = redondeo(89 × (0,75 × c + 0,25 × k)), con c = criterios cumplidos /
 *    criterios y k = casos que coinciden / casos. Los criterios pesan más porque un fallo de formato hace fallar TODOS
 *    los casos a la vez (var-01 sin dos decimales: 2/3 criterios y 0/3 casos → 45). Nunca pasa de 89.
 *  - SyntaxError o excepción: los casos no se pueden ejecutar, así que cuentan solo los criterios (juzgados sobre la
 *    lógica): puntaje = redondeo(69 × criterios cumplidos / criterios). Un error aislado con la lógica bien da 69, y
 *    con una cuarta parte de los criterios fallando, 52: cae en 50-69. Nunca pasa de 69.
 * Mismo veredicto → mismo puntaje. Los cortes de abajo traducen el número a un título.
 */
export const RUBRICA: { desde: number; titulo: string; criterio: string }[] = [
  { desde: 70, titulo: "🔧 Casi", criterio: "cumple casi todos los criterios y falla algún caso límite" },
  { desde: 50, titulo: "🔧 Casi", criterio: "la lógica está bien pero un solo error impide que funcione (un error de sintaxis aislado, una excepción en una línea) o falta un criterio entero" },
  { desde: 25, titulo: "Vas avanzando", criterio: "tiene parte del enfoque, pero la lógica central falla con entradas normales o faltan varios criterios" },
  { desde: 0, titulo: "Por empezar", criterio: "no aborda el problema todavía o el enfoque no lleva a la solución" },
];

/** Cortes del título cuando aún no está resuelto, de mayor a menor. Salen de RUBRICA: cámbialos allí. */
export const TITULOS_POR_PUNTAJE: { desde: number; titulo: string }[] = RUBRICA.map(({ desde, titulo }) => ({ desde, titulo }));

/** La fórmula de arriba. Determinista: el mismo veredicto da siempre el mismo resultado. */
export function puntuar(v: { ejecucion: Ejecucion; criterios: boolean[]; casos: boolean[] }): { correcto: boolean; puntaje: number } {
  const c = v.criterios.filter(Boolean).length;
  const k = v.casos.filter(Boolean).length;
  const correcto = v.ejecucion === "ok" && v.criterios.length > 0 && c === v.criterios.length && k === v.casos.length;
  if (correcto) return { correcto, puntaje: 100 };
  if (v.ejecucion !== "ok") return { correcto, puntaje: v.criterios.length ? Math.round((69 * c) / v.criterios.length) : 0 };
  const fc = v.criterios.length ? c / v.criterios.length : 0;
  const fk = v.casos.length ? k / v.casos.length : fc;
  return { correcto, puntaje: Math.min(89, Math.round(89 * (0.75 * fc + 0.25 * fk))) };
}

/** Lo que devuelve el modelo con el esquema nuevo (lib/prompt.ts), ya validado. */
export type ResultadoModelo = { ok: true; retro: Retro } | { ok: false; error: string };

/**
 * Convierte la respuesta del modelo en una Retro, calculando correcto y puntaje en el servidor. Los criterios y los
 * casos se emparejan POR POSICIÓN con los del ejercicio; uno que falte cuenta como no cumplido.
 */
export function calificar(
  ej: { criterios: string[]; casos: { entrada: string; salida: string }[] }, crudo: unknown,
): ResultadoModelo {
  let d: unknown = crudo;
  if (typeof d === "string") {
    try {
      d = JSON.parse(d);
    } catch {
      return { ok: false, error: "Respuesta ilegible del tutor." };
    }
  }
  const r = (d ?? {}) as Record<string, unknown>;
  if (typeof r.resumen !== "string" || !Array.isArray(r.criterios)) {
    return { ok: false, error: "El tutor devolvió una revisión incompleta." };
  }
  const ejecucion: Ejecucion = r.ejecucion === "sintaxis" || r.ejecucion === "excepcion" ? r.ejecucion : "ok";
  const crit = r.criterios as Record<string, unknown>[];
  const cas = (Array.isArray(r.casos) ? r.casos : []) as Record<string, unknown>[];
  const criterios = ej.criterios.map((criterio, i) => ({ criterio, cumple: crit[i]?.cumple === true, nota: limpiarTexto(crit[i]?.nota) }));
  const casos = ej.casos.map((c, i) => ({ entrada: c.entrada, esperada: c.salida, obtenida: limpiarTexto(cas[i]?.obtenida),
    coincide: ejecucion === "ok" && cas[i]?.coincide === true }));
  const { correcto, puntaje } = puntuar({ ejecucion, criterios: criterios.map((c) => c.cumple), casos: casos.map((c) => c.coincide) });
  const base = leerResultado({ retro: { ...r, correcto, puntaje } });
  if (!base.ok) return base;
  let { problemas, resumen, pista } = base.retro;
  if (correcto) problemas = [];
  else if (!problemas.length) {
    // el modelo escribió como si estuviera resuelto: el resumen y la pista tampoco sirven
    const f0 = casos.find((c) => !c.coincide);
    resumen = "Vas por buen camino, pero tu código todavía no cumple todo lo que pide el enunciado.";
    pista = f0 && ejecucion === "ok"
      ? `Prueba a mano con ${f0.entrada}: ¿qué da tu código y qué se espera?`
      : "Revisa cada criterio del enunciado con un ejemplo pequeño: ¿cuál no se cumple todavía?";
    // el modelo no vio el fallo pero un caso lo muestra: se dice con el propio caso (es público, no da la solución)
    const f = casos.find((c) => !c.coincide);
    problemas = [{ linea: 0, explicacion: f && ejecucion === "ok"
      ? `Con ${f.entrada} se espera ${f.esperada}${f.obtenida ? ` y tu programa da ${f.obtenida}` : ""}.`
      : "Hay un criterio del enunciado que todavía no se cumple: vuelve a leerlo y prueba tu código con un ejemplo." }];
  }
  return { ok: true, retro: { ...base.retro, resumen, pista, problemas, ejecucion, criterios, casos } };
}

export const tituloRetro = (r: Pick<Retro, "correcto" | "puntaje">) =>
  r.correcto ? "✅ ¡Resuelto!" : (TITULOS_POR_PUNTAJE.find((t) => r.puntaje >= t.desde)?.titulo ?? "Por empezar");
