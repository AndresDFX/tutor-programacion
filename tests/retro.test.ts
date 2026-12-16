import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RETRO_SIN_CAMBIOS, leerResultado, limpiarTexto, tituloRetro } from "../lib/retro";
import { armarPrompt, esPlantilla } from "../lib/prompt";
import { EJERCICIOS, TEMAS, porId } from "../lib/ejercicios";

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

test("limpia comillas sueltas y espacios de todos los campos, sin tocar las emparejadas", () => {
  const r = leerResultado({
    retro: {
      ...valida.retro,
      resumen: '  Vas bien. ',
      aciertos: ['"Lees la entrada.', "  ", 'Usas "suma" como acumulador.'],
      problemas: [{ linea: 2, explicacion: 'Revisa el «límite» del bucle.»' }],
      pista: '¿Cómo limitarías los decimales al imprimir?"',
    },
  });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.retro.resumen, "Vas bien.");
  assert.deepEqual(r.retro.aciertos, ["Lees la entrada.", 'Usas "suma" como acumulador.']);
  assert.equal(r.retro.problemas[0].explicacion, "Revisa el «límite» del bucle.");
  assert.equal(r.retro.pista, "¿Cómo limitarías los decimales al imprimir?");
});

test("limpiarTexto: comillas que envuelven todo, emparejadas al final y apóstrofos", () => {
  assert.equal(limpiarTexto('"¿Qué devuelve input()?"'), "¿Qué devuelve input()?");
  assert.equal(limpiarTexto("“Piensa en el residuo.”"), "Piensa en el residuo.");
  assert.equal(limpiarTexto('Imprime "par"'), 'Imprime "par"');
  assert.equal(limpiarTexto('Compara "a" y "b"'), 'Compara "a" y "b"');
  assert.equal(limpiarTexto("'Prueba con n = 3"), "Prueba con n = 3");
  assert.equal(limpiarTexto(null), "");
});

test("la plantilla sin tocar se reconoce y su respuesta fija pasa la validación", () => {
  const ej = porId("var-01")!;
  assert.ok(esPlantilla(ej, ej.plantilla));
  assert.ok(esPlantilla(ej, "\n  " + ej.plantilla.trim() + "  \n\n"));
  assert.ok(!esPlantilla(ej, "base = input()\naltura = input()\n"));
  const r = leerResultado({ retro: RETRO_SIN_CAMBIOS });
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.retro.puntaje, 0);
});

test("título según puntaje", () => {
  assert.equal(tituloRetro({ correcto: true, puntaje: 100 }), "✅ ¡Resuelto!");
  assert.equal(tituloRetro({ correcto: false, puntaje: 60 }), "🔧 Casi");
  assert.equal(tituloRetro({ correcto: false, puntaje: 50 }), "🔧 Casi");
  assert.equal(tituloRetro({ correcto: false, puntaje: 49 }), "Vas avanzando");
  assert.equal(tituloRetro({ correcto: false, puntaje: 25 }), "Vas avanzando");
  assert.equal(tituloRetro({ correcto: false, puntaje: 24 }), "Por empezar");
  assert.equal(tituloRetro({ correcto: false, puntaje: 5 }), "Por empezar");
});

test("el prompt lleva la plantilla y los casos de regresión cubren los 10 ejercicios", () => {
  const ej = porId("var-01")!;
  assert.ok(armarPrompt(ej, "x = 1").includes("<plantilla>\nbase = \naltura = \n</plantilla>"));
  const casos = JSON.parse(readFileSync(new URL("./casos-pistas.json", import.meta.url), "utf8")) as {
    ejercicio: string;
    error: string;
    correcto: string;
  }[];
  assert.deepEqual(new Set(casos.map((c) => c.ejercicio)), new Set(EJERCICIOS.map((e) => e.id)));
  for (const c of casos) assert.ok(c.error.trim() && c.correcto.trim(), c.ejercicio);
});
