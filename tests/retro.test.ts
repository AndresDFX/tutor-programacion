import { test } from "node:test";
import assert from "node:assert/strict";
import { leerResultado } from "../src/retro";
import { EJERCICIOS, TEMAS, porId } from "../src/ejercicios/catalogo";

const valida = {
  retro: {
    correcto: false,
    puntaje: 60,
    resumen: "Casi.",
    aciertos: ["a"],
    problemas: [{ linea: 3, explicacion: "range(n)" }],
    pista: "p",
  },
};

test("acepta una retro válida, también como texto JSON", () => {
  for (const crudo of [valida, JSON.stringify(valida)]) {
    const r = leerResultado(crudo);
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.retro.problemas[0].linea, 3);
  }
});

test("devuelve el error del backend tal cual", () => {
  assert.deepEqual(leerResultado({ error: "Llegaste al límite" }), { ok: false, error: "Llegaste al límite" });
});

test("rechaza respuestas incompletas o ilegibles", () => {
  assert.equal(leerResultado({ retro: { puntaje: 10 } }).ok, false);
  assert.equal(leerResultado("{no json").ok, false);
  assert.equal(leerResultado(null).ok, false);
});

test("acota el puntaje y limpia problemas vacíos", () => {
  const r = leerResultado({ retro: { ...valida.retro, puntaje: 140, problemas: [{ linea: -2, explicacion: "" }] } });
  assert.ok(r.ok);
  if (r.ok) {
    assert.equal(r.retro.puntaje, 100);
    assert.equal(r.retro.problemas.length, 0);
  }
});

test("catálogo: ids únicos, temas conocidos y criterios presentes", () => {
  const ids = EJERCICIOS.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  const temas = new Set(TEMAS.map((t) => t.id));
  for (const e of EJERCICIOS) {
    assert.ok(temas.has(e.tema), e.id);
    assert.ok(e.criterios.length > 0, e.id);
    assert.equal(porId(e.id), e);
  }
});
