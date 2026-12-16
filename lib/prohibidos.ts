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
import { porId } from "./ejercicios";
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
  "lis-02": ["set auxiliar", "append", "not in", "dict.fromkeys", "mantienen el orden de inserción",
    // describen el algoritmo de la solución (pista de producción del 16-12)
    "hayas visto", "has visto", "ya viste", "visto antes"],
};

/** Frases que dictan el cambio, en cualquier ejercicio. */
export const FRASES_DICTADO = ["en lugar de", "en vez de", "reemplaza", "reemplázalo", "sustituye", "cámbialo por",
  "cambia el operador", "cambia la función", "por el de comparación",
  ...["¿qué operador…?", "¿qué palabra reservada…?", "¿qué palabra clave…?", "¿qué función…?", "¿qué método…?"]];

/**
 * Preguntas que piden NOMBRAR la pieza que falta (16-12: «¿qué operador te deja con la parte entera…?», «¿qué palabra
 * reservada usas para entregar un valor…?»). Criterio: el interrogativo (qué/que/cuál/cual/cuáles) va SEGUIDO de la
 * categoría, con «es el/la» opcional en medio. Así «¿qué hace el operador que usaste?» o «¿qué produce la función en
 * la línea 3?» pasan (el interrogativo va con un verbo), y «¿qué función cumple la línea 3?» también (función = papel).
 * Límite conocido: «¿qué operador usaste en la línea 2?» se veta aunque pregunte por lo que el estudiante ya escribió;
 * se acepta porque sanear() solo quita esa frase y el reintento lo reformula.
 */
const INTERROGATIVO = "(?<![\\p{L}])(?:qu[eé]|cu[aá]l(?:es)?)\\s+(?:es\\s+(?:el|la)\\s+|son\\s+(?:los|las)\\s+)?";
const PREGUNTAS: Record<string, RegExp> = {
  "¿qué operador…?": new RegExp(INTERROGATIVO + "operador(?:es)?(?![\\p{L}])", "u"),
  "¿qué palabra reservada…?": new RegExp(INTERROGATIVO + "palabras?\\s+reservadas?", "u"),
  "¿qué palabra clave…?": new RegExp(INTERROGATIVO + "palabras?\\s+claves?", "u"),
  "¿qué función…?": new RegExp(INTERROGATIVO + "funci[oó]n(?:es)?(?![\\p{L}])(?!\\s+(?:cumple|tiene|hace|desempeña))", "u"),
  "¿qué método…?": new RegExp(INTERROGATIVO + "m[eé]todos?(?![\\p{L}])", "u"),
};

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patron = (t: string) => {
  if (PREGUNTAS[t]) return PREGUNTAS[t];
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

/**
 * Pista fija por ejercicio cuando hay que sanear (17-12): en lis-02 el modelo describía el algoritmo con una paráfrasis
 * nueva cada vez, y ninguna lista de frases lo cerraba. Apunta a OBSERVAR el fallo. Solo para los ejercicios que lo
 * necesitan; los demás usan lo que queda de la pista o PISTA_RESPALDO.
 */
export const PISTA_RESPALDO_POR_EJERCICIO: Record<string, string> = {
  "lis-02": "Prueba a mano con [3, 1, 2, 1, 3]: ¿en qué orden salen los elementos y en qué orden deberían salir?",
};

export const PISTA_RESPALDO =
  "Prueba tu código a mano con un ejemplo pequeño del enunciado: ¿qué sale en cada paso y qué debería salir?";

/**
 * Resumen de respaldo cuando sanear() vacía el resumen: dice algo útil (cuántas cosas revisar y dónde) usando solo
 * datos de la retro YA saneada, así que no puede revelar nada nuevo.
 */
export function resumenRespaldo(r: Pick<Retro, "aciertos" | "problemas">): string {
  const n = r.problemas.length;
  const lineas = [...new Set(r.problemas.map((p) => p.linea).filter((l) => l > 0))].sort((a, b) => a - b);
  const inicio = r.aciertos.length ? "Vas bien en lo básico" : "Ya tienes un punto de partida";
  if (!n) return `${inicio}; la pista de abajo te dice por dónde seguir.`;
  const cosas = n === 1 ? "hay una cosa que revisar" : `hay ${n} cosas que revisar`;
  const generales = n - r.problemas.filter((p) => p.linea > 0).length;
  const lista = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}` : xs[0]);
  const donde = lineas.length
    ? ` en ${lineas.length === 1 ? "la línea" : "las líneas"} ${lista(lineas.map(String))}${generales ? " y en el programa en general" : ""}`
    : "";
  return `${inicio}; ${cosas}${donde}.`;
}

/** Quita las frases que contienen un término vetado. Si la pista queda vacía, pone una genérica que no da nada. */
export function sanear(r: Retro, vetados: string[]): Retro {
  const malo = (s: string) => vetados.some((t) => patron(t).test(s.toLowerCase()));
  const limpiar = (s: string) => {
    const frases = s.split(/(?<=[.!?])\s+/u).map((f) => f.trim()).filter(Boolean);
    const quedan = frases.filter((f) => !malo(f));
    let t = quedan.join(" ").trim();
    // si se quitó la primera frase, la que queda no puede empezar por un conector («Además, el bucle…», 16-12 fun-01)
    if (t && quedan[0] !== frases[0]) {
      t = t.replace(/^(?:además|también|por otro lado|sin embargo|pero|y)\b,?\s*/iu, "");
      t = t.charAt(0).toUpperCase() + t.slice(1);
    }
    return t;
  };
  const problemas = r.problemas
    .map((p) => ({ ...p, explicacion: limpiar(p.explicacion) || "Revisa esta línea con un ejemplo a mano." }));
  const resumen = limpiar(r.resumen) || resumenRespaldo({ aciertos: r.aciertos, problemas });
  return { ...r, resumen, pista: limpiar(r.pista) || PISTA_RESPALDO, problemas };
}

export const ACIERTO_RESPALDO = "Tu programa cumple lo que pide el enunciado.";

/** Cómo nombra el tutor, sin decir la llamada, lo que hace cada pieza típica de una plantilla. */
const PARAFRASIS: Record<string, string[]> = {
  input: ["lees", "leer", "lee", "entrada", "entradas"],
  float: ["decimal", "decimales", "conviertes", "convierte", "conversión"],
  int: ["entero", "enteros", "conviertes", "convierte", "conversión"],
  def: ["defines", "definir", "define", "firma"],
};
const sinLineas = (t: string) => t.replace(/\b(?:l[ií]neas?)\s+\d+(?:\s*(?:,|y|-|a)\s*\d+)*/giu, " ");
const menciona = (texto: string, t: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}_.])${escapar(t)}(?![\\p{L}\\p{N}_])`, "iu").test(texto);

/**
 * Aciertos que solo elogian la plantilla (16-12, cond-02: «Conviertes el texto a número con float()», y float(input())
 * venía dado). Heurística:
 *  - «de la plantilla» = las llamadas (float, input, int…) y los nombres definidos con def en la plantilla, más sus
 *    paráfrasis habituales (PARAFRASIS: «lees», «entrada», «decimal», «conviertes», «defines»…).
 *  - «del estudiante» = identificadores de 2+ letras (incluidas palabras de Python como if o for) y números que están en su código y NO en la
 *    plantilla (los números de línea del texto no cuentan).
 * Un acierto se quita si menciona algo de la plantilla y nada del estudiante. Límites: solo ve las paráfrasis de PARAFRASIS
 * («pasas la nota a número» se queda), y si el estudiante reusa una llamada de la plantilla en su parte (otro
 * float(input())), un acierto que solo diga «float()» se quita aunque hable de lo suyo. Si un código correcto se queda
 * sin aciertos, se pone uno genérico.
 */
export function quitarAciertosDePlantilla(r: Retro, plantilla: string, codigo: string): { retro: Retro; quitados: string[] } {
  const ids = (t: string) => new Set(t.match(/[A-Za-z_][A-Za-z0-9_]*|\d+(?:\.\d+)?/g) ?? []);
  const llamadas = [...plantilla.matchAll(/([A-Za-z_]\w*)\s*\(/g)].map((m) => m[1]).filter((x) => x !== "def");
  const definidas = [...plantilla.matchAll(/def\s+(\w+)/g)].map((m) => m[1]);
  // los nombres, y cómo los dice el tutor sin nombrarlos («lees la entrada como número decimal», 16-12 cond-02)
  const dePlantilla = new Set([...llamadas, ...definidas, ...llamadas.flatMap((x) => PARAFRASIS[x] ?? []),
    ...(definidas.length ? PARAFRASIS.def : [])]);
  const enPlantilla = ids(plantilla);
  // una sola letra (i, x) casaría con palabras sueltas del español; los números sí cuentan
  const delEstudiante = [...ids(codigo)].filter((t) => !enPlantilla.has(t) && (t.length >= 2 || /\d/.test(t)));
  if (!dePlantilla.size) return { retro: r, quitados: [] };
  const quitados: string[] = [];
  const aciertos = r.aciertos.filter((a) => {
    const t = sinLineas(a);
    const solo = [...dePlantilla].some((p) => menciona(t, p)) && !delEstudiante.some((e) => menciona(t, e));
    if (solo) quitados.push(a);
    return !solo;
  });
  if (r.correcto && !aciertos.length) aciertos.push(ACIERTO_RESPALDO);
  return { retro: { ...r, aciertos }, quitados };
}

/**
 * El flujo entero, el mismo en la ruta y en scripts/probar-pistas.ts: si la retro nombra un término vetado, UN
 * reintento diciéndole qué evitar (`reintentar`); si el reintento también lo nombra (o falla), se sanea.
 */
export async function aplicarFiltro(
  r: Retro, ejercicioId: string, codigo: string, reintentar: (evitar: string[]) => Promise<Retro | null>,
): Promise<{ retro: Retro; accion: "limpia" | "reintento" | "saneada"; terminos: string[]; aciertosQuitados: string[] }> {
  const plantilla = porId(ejercicioId)?.plantilla ?? "";
  const sinPlantilla = (x: Retro) => quitarAciertosDePlantilla(x, plantilla, codigo);
  const a = sinPlantilla(r);
  // Si ya está resuelto no hay solución que revelar: la mejora opcional puede nombrar lo que quiera
  if (r.correcto) return { retro: a.retro, accion: "limpia", terminos: [], aciertosQuitados: a.quitados };
  const vetados = terminosVetados(ejercicioId, codigo);
  const terminos = hallados(r, vetados);
  if (!terminos.length) return { retro: a.retro, accion: "limpia", terminos, aciertosQuitados: a.quitados };
  let otra: Retro | null = null;
  try {
    otra = await reintentar(terminos);
  } catch {
    otra = null;
  }
  if (otra && !hallados(otra, vetados).length) {
    const b = sinPlantilla(otra);
    return { retro: b.retro, accion: "reintento", terminos, aciertosQuitados: b.quitados };
  }
  const b = sinPlantilla(otra ?? r);
  const saneada = sanear(b.retro, vetados);
  const fija = PISTA_RESPALDO_POR_EJERCICIO[ejercicioId];
  return { retro: fija ? { ...saneada, pista: fija } : saneada, accion: "saneada", terminos, aciertosQuitados: b.quitados };
}
