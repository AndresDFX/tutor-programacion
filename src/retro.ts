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
      resumen: r.resumen,
      aciertos: lista(r.aciertos).map(String).slice(0, 4),
      problemas: lista(r.problemas)
        .map((p) => p as Record<string, unknown>)
        .map((p) => ({ linea: Math.max(0, Number(p.linea) || 0), explicacion: String(p.explicacion ?? "") }))
        .filter((p) => p.explicacion)
        .slice(0, 5),
      pista: String(r.pista ?? ""),
    },
  };
}
