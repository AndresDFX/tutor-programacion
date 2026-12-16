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

test("puntuar: determinista, correcto solo con todo bien, tope 89 y 69", async () => {
  const { puntuar } = await import("../lib/retro");
  const t = (n: number, k: number, of = 0) => Array.from({ length: n }, (_, i) => i >= of && i < of + k);
  assert.deepEqual(puntuar({ ejecucion: "ok", criterios: [true, true, true], casos: [true, true, true] }), { correcto: true, puntaje: 100 });
  // fun-02 con > estricto: 2 de 3 criterios y 1 de 3 casos → 52, no resuelto
  assert.deepEqual(puntuar({ ejecucion: "ok", criterios: [true, true, false], casos: [false, false, true] }), { correcto: false, puntaje: 52 });
  // un solo caso falla: nunca 90+
  assert.deepEqual(puntuar({ ejecucion: "ok", criterios: [true, true, true], casos: [true, true, false] }), { correcto: false, puntaje: 82 });
  // var-01 sin dos decimales: 2/3 criterios, 0/3 casos
  assert.equal(puntuar({ ejecucion: "ok", criterios: [true, true, false], casos: [false, false, false] }).puntaje, 45);
  assert.ok(puntuar({ ejecucion: "ok", criterios: t(20, 20), casos: [...t(20, 20), false] }).puntaje <= 89);
  // error de sintaxis aislado con la lógica bien: 50-69
  const s = puntuar({ ejecucion: "sintaxis", criterios: [true, true, true], casos: [false, false, false] });
  assert.deepEqual(s, { correcto: false, puntaje: 69 });
  assert.equal(puntuar({ ejecucion: "excepcion", criterios: [true, true, true, false], casos: [] }).puntaje, 52);
  assert.equal(tituloRetro(s), "🔧 Casi");
  assert.equal(puntuar({ ejecucion: "sintaxis", criterios: [false, false, false], casos: [] }).puntaje, 0);
});

test("calificar: el servidor decide correcto y puntaje; ignora los del modelo", async () => {
  const { calificar } = await import("../lib/retro");
  const ej = porId("fun-02")!;
  const base = { resumen: "¡Resuelto!", aciertos: ["Comparas los tres."], problemas: [], pista: "Extensión.",
    correcto: true, puntaje: 100, ejecucion: "ok",
    criterios: [{ cumple: true, nota: "" }, { cumple: true, nota: "" }, { cumple: false, nota: "empate" }],
    casos: [{ obtenida: "1", coincide: false }, { obtenida: "5", coincide: false }, { obtenida: "3", coincide: true }] };
  const r = calificar(ej, base);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.retro.correcto, false);
  assert.equal(r.retro.puntaje, 52);
  // el modelo escribió como si estuviera resuelto: el servidor pone el fallo del caso
  assert.match(r.retro.problemas[0].explicacion, /maximo\(5, 5, 1\).*5.*1/);
  assert.match(r.retro.pista, /maximo\(5, 5, 1\)/);
  assert.equal(r.retro.casos?.[0].esperada, "5");
  // criterios o casos que faltan cuentan como no cumplidos
  const f = calificar(ej, { ...base, criterios: [{ cumple: true }], casos: [] });
  assert.ok(f.ok && !f.retro.correcto);
  // todo bien → 100 y sin problemas
  const ok = calificar(ej, { ...base, problemas: [{ linea: 1, explicacion: "x" }],
    criterios: ej.criterios.map(() => ({ cumple: true, nota: "" })), casos: ej.casos.map((c) => ({ obtenida: c.salida, coincide: true })) });
  assert.ok(ok.ok && ok.retro.correcto && ok.retro.puntaje === 100 && ok.retro.problemas.length === 0);
  // con sintaxis, los casos no cuentan aunque el modelo diga que coinciden
  const sx = calificar(ej, { ...base, ejecucion: "sintaxis", criterios: ej.criterios.map(() => ({ cumple: true })),
    casos: ej.casos.map(() => ({ coincide: true })), problemas: [{ linea: 2, explicacion: "SyntaxError" }] });
  assert.ok(sx.ok && !sx.retro.correcto && sx.retro.puntaje === 69);
  assert.equal(calificar(ej, { resumen: "x" }).ok, false);
});

test("una retro ANTIGUA guardada (sin veredicto) se sigue leyendo igual", () => {
  const vieja = { correcto: true, puntaje: 100, resumen: "Bien.", aciertos: ["a"], problemas: [], pista: "p" };
  const r = leerResultado({ retro: vieja });
  assert.ok(r.ok);
  if (r.ok) {
    assert.deepEqual(r.retro, vieja);
    assert.equal(tituloRetro(r.retro), "✅ ¡Resuelto!");
  }
});

test("cada ejercicio tiene 2 o 3 casos de prueba", () => {
  for (const e of EJERCICIOS) assert.ok(e.casos.length >= 2 && e.casos.length <= 3, e.id);
  assert.deepEqual(porId("fun-02")!.casos.map((c) => c.salida), ["5", "5", "3"]);
});
