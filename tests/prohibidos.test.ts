import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ACIERTO_RESPALDO, PISTA_RESPALDO, PROHIBIDOS, aplicarFiltro, hallados, quitarAciertosDePlantilla, resumenRespaldo, sanear,
  terminosVetados } from "../lib/prohibidos";
import { inicioDiaBogota } from "../lib/cupo";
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

test("preguntas que piden nombrar la pieza: se vetan; las que preguntan qué hace algo, no", () => {
  const v = terminosVetados("cond-02", "");
  const veta = [
    "¿Qué operador te deja con solo la parte entera de una división?",
    "¿Que operador usarías aquí?",
    "¿Cuál es el operador que compara?",
    "¿Qué palabra reservada usas en una función para entregar un valor?",
    "¿Cuál es la palabra clave para salir del bucle?",
    "¿Qué función convierte el texto en número?",
    "¿Cuál función de Python te sirve?",
    "¿Qué método de las listas quita un elemento?",
    "¿Qué metodo usarías?",
  ];
  for (const p of veta) assert.ok(hallados(retro(p), v).length > 0, p);
  const permite = [
    "¿Qué hace el operador que usaste en la línea 2?",
    "¿Qué produce la función con la entrada 4?",
    "¿Qué función cumple la línea 3 en tu programa?",
    "¿Qué devuelve tu función cuando n es 1?",
    "Con 3725, ¿qué imprime tu programa y qué debería imprimir?",
    "¿Qué tipo de dato entrega input()?",
  ];
  for (const p of permite) assert.deepEqual(hallados(retro(p), v), [], p);
});

test("las tres pistas del límite del 16-12 las caza el filtro", () => {
  const casos = JSON.parse(readFileSync("tests/casos-pistas.json", "utf-8")) as
    { ejercicio: string; error: string; produccion: string; limite?: boolean; prohibido: string[] }[];
  const limite = casos.filter((c) => c.limite);
  assert.deepEqual(limite.map((c) => c.ejercicio), ["var-02", "fun-01", "lis-02"]);
  for (const c of limite) {
    const h = hallados(retro(c.produccion), terminosVetados(c.ejercicio, c.error));
    for (const p of c.prohibido) assert.ok(h.includes(p), `${c.ejercicio}: ${p} en ${h}`);
  }
});

test("lis-02: describir el algoritmo («los que no has visto antes») se veta", () => {
  const v = terminosVetados("lis-02", "def unicos(lista):\n    return list(set(lista))\n");
  assert.ok(hallados(retro("¿Cómo agregarías cada elemento solo si no lo has visto antes?"), v).length > 0);
  assert.deepEqual(hallados(retro("Prueba con [3, 1, 2, 1, 3]: ¿qué devuelve y qué debería devolver?"), v), []);
});

test("resumen de respaldo: cuenta los problemas y sus líneas, sin texto nuevo", () => {
  const p = (linea: number) => ({ linea, explicacion: "x" });
  assert.equal(resumenRespaldo({ aciertos: ["a"], problemas: [p(4), p(5), p(0)] }),
    "Vas bien en lo básico; hay 3 cosas que revisar en las líneas 4 y 5 y en el programa en general.");
  assert.equal(resumenRespaldo({ aciertos: [], problemas: [p(2)] }),
    "Ya tienes un punto de partida; hay una cosa que revisar en la línea 2.");
  assert.equal(resumenRespaldo({ aciertos: ["a"], problemas: [p(0)] }), "Vas bien en lo básico; hay una cosa que revisar.");
  assert.equal(resumenRespaldo({ aciertos: [], problemas: [] }), "Ya tienes un punto de partida; la pista de abajo te dice por dónde seguir.");
  // sanear lo usa cuando el resumen entero dictaba la solución
  const v = terminosVetados("fun-01", "print(False)");
  const s = sanear({ ...retro("¿Qué devuelve con 4?", "Línea 4: imprime en pantalla.", "Usa return en ambos casos."),
    aciertos: ["Recorres los divisores."] }, v);
  assert.equal(s.resumen, "Vas bien en lo básico; hay una cosa que revisar en la línea 3.");
});

test("sanear: lo que queda del resumen no empieza por un conector suelto", () => {
  const v = terminosVetados("fun-01", "print(False)");
  const s = sanear(retro("p", "x", "Usas print en lugar de devolver. Además, el bucle no termina cuando encuentra un divisor."), v);
  assert.equal(s.resumen, "El bucle no termina cuando encuentra un divisor.");
});

test("aciertos que solo elogian la plantilla se quitan; los del estudiante se quedan", () => {
  const plantilla = "nota = float(input())\n";
  const codigo = "nota = float(input())\nif nota >= 4.5:\n    print(\"Excelente\")\nelse:\n    print(\"Reprobado\")\n";
  const r: Retro = { ...retro("p"), correcto: false, aciertos: [
    "Conviertes el texto a número con float().",
    "Lees la nota con input() en la línea 1.",
    "Comparas la nota con 4.5 para decidir si es Excelente.",
    "Usas if y else para separar los casos.",
    "Organizas bien el programa.",
    "Lees la entrada como número decimal.",
  ] };
  const { retro: f, quitados } = quitarAciertosDePlantilla(r, plantilla, codigo);
  assert.deepEqual(quitados, ["Conviertes el texto a número con float().", "Lees la nota con input() en la línea 1.",
    "Lees la entrada como número decimal."]);
  assert.equal(f.aciertos.length, 3);
  // fun-01: el def venía en la plantilla
  const g = quitarAciertosDePlantilla({ ...retro("p"), aciertos: ["Defines es_primo con su parámetro.", "es_primo devuelve False con 4."] },
    "def es_primo(n):\n    pass\n", "def es_primo(n):\n    return False\n");
  assert.deepEqual(g.retro.aciertos, ["es_primo devuelve False con 4."]);
  // un código correcto nunca se queda sin aciertos
  const h = quitarAciertosDePlantilla({ ...retro("p"), correcto: true, aciertos: ["Usas float() para la nota."] }, plantilla, codigo);
  assert.deepEqual(h.retro.aciertos, [ACIERTO_RESPALDO]);
  // plantilla sin llamadas (var-01: «base = »): no se quita nada
  const k = quitarAciertosDePlantilla({ ...retro("p"), aciertos: ["Usas float()."] }, "base = \naltura = \n", "base = float(input())");
  assert.deepEqual(k.quitados, []);
});

test("aplicarFiltro quita los aciertos de la plantilla también en un código correcto", async () => {
  const r: Retro = { ...retro("Para practicar: ¿y con una nota de 5.1?"), correcto: true, puntaje: 100,
    aciertos: ["Conviertes el texto a número con float().", "Validas que la nota esté entre 0 y 5."] };
  const f = await aplicarFiltro(r, "cond-02", "nota = float(input())\nif nota < 0 or nota > 5:\n    print(1)\n", async () => null);
  assert.deepEqual(f.retro.aciertos, ["Validas que la nota esté entre 0 y 5."]);
  assert.equal(f.aciertosQuitados.length, 1);
});

test("el día del cupo empieza a las 00:00 de Colombia (05:00 UTC)", () => {
  assert.equal(inicioDiaBogota(new Date("2026-12-16T23:30:00Z")).toISOString(), "2026-12-16T05:00:00.000Z");
  // a las 19:30 de Colombia del 16 (00:30 UTC del 17) sigue siendo el 16
  assert.equal(inicioDiaBogota(new Date("2026-12-17T00:30:00Z")).toISOString(), "2026-12-16T05:00:00.000Z");
  assert.equal(inicioDiaBogota(new Date("2026-12-17T04:59:00Z")).toISOString(), "2026-12-16T05:00:00.000Z");
  assert.equal(inicioDiaBogota(new Date("2026-12-17T05:00:00Z")).toISOString(), "2026-12-17T05:00:00.000Z");
});

test("lis-02: si hay que sanear, la pista es la fija que apunta a observar el fallo", async () => {
  const { PISTA_RESPALDO_POR_EJERCICIO } = await import("../lib/prohibidos");
  const mala = retro("¿Cómo agregarías solo los que no hayas visto antes?");
  const f = await aplicarFiltro(mala, "lis-02", "def unicos(lista):\n    return list(set(lista))\n", async () => mala);
  assert.equal(f.accion, "saneada");
  assert.equal(f.retro.pista, PISTA_RESPALDO_POR_EJERCICIO["lis-02"]);
  // los demás ejercicios no tienen pista fija
  const g = await aplicarFiltro(retro("Usa return."), "fun-01", "print(n)", async () => retro("Usa return."));
  assert.equal(g.retro.pista, PISTA_RESPALDO);
});

test("cupo: tope global primero (10 por defecto), 50 para las cuentas demo, 30 para el resto", async () => {
  const { decidirCupo, esCuentaDemo, limitesDelEntorno } = await import("../lib/cupo");
  const limites = limitesDelEntorno({});
  assert.deepEqual(limites, { usuario: 30, demo: 50, global: 10 });
  assert.deepEqual(limitesDelEntorno({ LIMITE_DIARIO: "10", LIMITE_DIARIO_DEMO: "x", LIMITE_GLOBAL_DIARIO: "200" }),
    { usuario: 10, demo: 50, global: 200 });
  // Los topes por usuario se prueban con un global holgado; el global por defecto (10) se prueba aparte
  const holgado = { ...limites, global: 1000 };
  const d = (email: string, usadosUsuario: number, usadosGlobal: number) =>
    decidirCupo({ email, usadosUsuario, usadosGlobal, limites: holgado });
  assert.ok(esCuentaDemo("Estudiante@Demo.Tutor-Programacion.Example"));
  assert.ok(!esCuentaDemo("x@demo.tutor-programacion.example.com"));
  assert.equal(d("a@b.co", 29, 10).permitido, true);
  assert.equal(d("a@b.co", 30, 10).permitido, false);
  assert.equal(d("estudiante@demo.tutor-programacion.example", 30, 10).permitido, true);
  assert.equal(d("estudiante@demo.tutor-programacion.example", 50, 10).permitido, false);
  assert.equal(decidirCupo({ email: "a@b.co", usadosUsuario: 0, usadosGlobal: 9, limites }).permitido, true);
  const g = decidirCupo({ email: "a@b.co", usadosUsuario: 0, usadosGlobal: 10, limites });
  assert.ok(!g.permitido && /toda la plataforma/.test(g.mensaje));
});
