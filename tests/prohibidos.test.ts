import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PISTA_RESPALDO, PROHIBIDOS, aplicarFiltro, hallados, sanear, terminosVetados } from "../lib/prohibidos";
import { EJERCICIOS } from "../lib/ejercicios";
import type { Retro } from "../lib/retro";

const retro = (pista: string, explicacion = "Revisa la línea 3.", resumen = "Casi lo tienes."): Retro => ({
  correcto: false, puntaje: 50, resumen, aciertos: [], problemas: [{ linea: 3, explicacion }], pista,
});

test("todos los ejercicios tienen su lista y el fixture no tiene términos fuera de ella", () => {
  for (const e of EJERCICIOS) assert.ok(e.id in PROHIBIDOS, e.id);
  const casos = JSON.parse(readFileSync("tests/casos-pistas.json", "utf-8")) as { ejercicio: string; error: string; produccion: string }[];
  for (const c of casos) {
    // lo que respondió producción (y no debe repetirse) lo caza el filtro, salvo las pistas que eran buenas
    if (["cond-02", "buc-01", "buc-02"].includes(c.ejercicio)) continue;
    const v = terminosVetados(c.ejercicio, c.error);
    assert.ok(hallados(retro(c.produccion), v).length > 0, `${c.ejercicio}: ${c.produccion}`);
  }
});

test("lo que el estudiante ya escribió no está vetado", () => {
  assert.ok(terminosVetados("fun-01", "def f(n):\n    print(n)").includes("return"));
  assert.ok(!terminosVetados("fun-01", "def f(n):\n    return n").includes("return"));
  assert.ok(!terminosVetados("var-01", "x = float(input())").includes("float("));
});

test("palabra entera: «format» no casa con «formato», «return» no con «returned»", () => {
  const v = terminosVetados("var-01", "");
  assert.deepEqual(hallados(retro("Revisa el formato de la salida."), v), []);
  assert.deepEqual(hallados(retro("Usa format para eso."), v), ["format"]);
  assert.deepEqual(hallados(retro("¿Qué número devuelve?"), terminosVetados("fun-01", "")), []);
});

test("las frases que dictan el cambio cuentan siempre", () => {
  const v = terminosVetados("cond-02", "");
  assert.deepEqual(hallados(retro("Usa uno en lugar del otro."), v), []);
  assert.deepEqual(hallados(retro("Pon esto en lugar de aquello."), v), ["en lugar de"]);
});

test("sanear quita solo las frases con términos vetados y nunca deja la pista vacía", () => {
  const v = terminosVetados("fun-01", "print(False)");
  const s = sanear(retro("¿Qué entrega una función a quien la llama? Usa return en ambos casos."), v);
  assert.equal(s.pista, "¿Qué entrega una función a quien la llama?");
  assert.equal(sanear(retro("Usa return."), v).pista, PISTA_RESPALDO);
  const e = sanear(retro("p", "Línea 3: usas print(False) en lugar de return False. Prueba con 4."), v);
  assert.equal(e.problemas[0].explicacion, "Prueba con 4.");
  assert.deepEqual(hallados(e, v), []);
});

test("aplicarFiltro: limpia no reintenta; reintento bueno se usa; reintento malo se sanea", async () => {
  let llamadas = 0;
  const ok = retro("¿Qué entrega una función a quien la llama?");
  const mala = retro("Usa return en ambos casos.");
  const a = await aplicarFiltro(ok, "fun-01", "print(n)", async () => { llamadas++; return mala; });
  assert.equal(a.accion, "limpia"); assert.equal(llamadas, 0);
  const b = await aplicarFiltro(mala, "fun-01", "print(n)", async (ev) => { assert.deepEqual(ev, ["return"]); return ok; });
  assert.equal(b.accion, "reintento"); assert.equal(b.retro.pista, ok.pista);
  const c = await aplicarFiltro(mala, "fun-01", "print(n)", async () => mala);
  assert.equal(c.accion, "saneada"); assert.equal(c.retro.pista, PISTA_RESPALDO);
  const d = await aplicarFiltro(mala, "fun-01", "print(n)", async () => { throw new Error("Bedrock caído"); });
  assert.equal(d.accion, "saneada");
});

test("aplicarFiltro no toca una solución correcta", async () => {
  const r = { ...retro("Usa return en lugar de print."), correcto: true };
  const f = await aplicarFiltro(r, "fun-01", "print(n)", async () => { throw new Error("no debe reintentar"); });
  assert.equal(f.accion, "limpia"); assert.equal(f.retro.pista, r.pista);
});
