// Cuenta de DEMOSTRACIÓN para el vídeo y para quien evalúe: una docente con un grupo y 8 estudiantes FICTICIOS
// con intentos ya hechos, más un estudiante sin grupo para grabar el flujo de unirse en vivo.
// Los intentos son de muestra (no los generó Bedrock); el panel los muestra igual que los reales.
//
//   AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... AWS_REGION=us-east-1 \
//   DEMO_PASSWORD=... node scripts/sembrar-demo.mjs            # crea (falla si ya existe)
//   AWS_CLI=... node scripts/sembrar-demo.mjs --borrar [--env preview]   # borra los usuarios (y en cascada todo lo suyo)
import { createClient, createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { spawnSync } from "node:child_process";

const DOMINIO = "demo.tutor-programacion.example";
const DOCENTE = { email: `docente@${DOMINIO}`, nombre: "Prof. Demo" };
const EN_VIVO = { email: `estudiante@${DOMINIO}`, nombre: "Estudiante Demo" };
const ESTUDIANTES = [
  ["Ana Ruiz", 0.95], ["Bruno Díaz", 0.8], ["Carla Mejía", 0.7], ["David Soto", 0.6],
  ["Elena Vargas", 0.85], ["Felipe Rojas", 0.45], ["Gina Torres", 0.65], ["Hugo Pardo", 0.35],
].map(([nombre, nivel], i) => ({ email: `e${i + 1}@${DOMINIO}`, nombre, nivel }));

const admin = createClient(process.env.AMPLIFY_BACKEND_URL, { awsCredentialsProvider: fromNodeProviderChain() });

// Por ejercicio: dificultad (resta al nivel del estudiante) y un intento fallido típico + uno correcto.
const R = (puntaje, resumen, aciertos, problemas, pista) => ({ correcto: puntaje >= 90, puntaje, resumen, aciertos, problemas, pista });
const CASOS = {
  "var-01": [0.05, "base = float(input())\naltura = float(input())\nprint(base * altura)",
    R(70, "Calculas bien el área, pero falta el formato.", ["Conviertes la entrada a float."], [{ linea: 3, explicacion: "El enunciado pide dos decimales." }], "¿Cómo le pides a una f-string que muestre solo 2 decimales?"),
    "base = float(input())\naltura = float(input())\nprint(f\"{base * altura:.2f}\")"],
  "var-02": [0.15, "segundos = int(input())\nh = segundos / 3600\nm = segundos / 60\nprint(h, 'h', m, 'min')",
    R(40, "La idea va bien, pero / da decimales y faltan los segundos.", ["Lees la entrada como entero."], [{ linea: 2, explicacion: "/ devuelve un decimal: 3725 / 3600 no es 1." }, { linea: 3, explicacion: "Los minutos deben salir de lo que sobra tras quitar las horas." }], "Hay un operador que da el cociente entero y otro que da el residuo."),
    "segundos = int(input())\nh = segundos // 3600\nm = segundos % 3600 // 60\ns = segundos % 60\nprint(f\"{h} h {m} min {s} s\")"],
  "cond-01": [0.0, "n = int(input())\nif n / 2 == 0:\n    print('par')\nelse:\n    print('impar')",
    R(50, "La estructura if/else es correcta; la condición no.", ["Usas if/else con las dos salidas."], [{ linea: 2, explicacion: "n / 2 solo vale 0 cuando n es 0." }], "¿Qué operación te da el residuo de una división?"),
    "n = int(input())\nif n % 2 == 0:\n    print('par')\nelse:\n    print('impar')"],
  "cond-02": [0.2, "nota = float(input())\nif nota >= 3.0:\n    print('Aprobado')\nelif nota >= 4.5:\n    print('Excelente')\nelse:\n    print('Reprobado')",
    R(45, "Las condiciones están en un orden que nunca deja llegar a «Excelente».", ["Usas elif."], [{ linea: 4, explicacion: "Una nota de 4.8 ya entra por la línea 2." }, { linea: 2, explicacion: "Falta validar el rango 0-5." }], "Prueba tu código a mano con 4.8 y con 7."),
    "nota = float(input())\nif nota < 0 or nota > 5:\n    print('Nota inválida')\nelif nota >= 4.5:\n    print('Excelente')\nelif nota >= 3.0:\n    print('Aprobado')\nelse:\n    print('Reprobado')"],
  "buc-01": [0.35, "n = int(input())\nsuma = 0\nfor i in range(n):\n    suma += i\nprint(suma)",
    R(60, "Casi: el acumulador y el bucle están bien, pero te falta un número.", ["Inicializas el acumulador en 0.", "Usas un bucle for."], [{ linea: 3, explicacion: "range(n) se detiene antes de n y empieza en 0." }], "¿Qué números recorre realmente tu bucle si n = 3?"),
    "n = int(input())\nsuma = 0\nfor i in range(1, n + 1):\n    suma += i\nprint(suma)"],
  "buc-02": [0.4, "secreto = 7\nintentos = 0\nx = int(input())\nwhile x != secreto:\n    if x < secreto:\n        print('más alto')\n    else:\n        print('más bajo')\nprint(intentos)",
    R(30, "El bucle nunca termina si el primer intento falla.", ["Comparas mayor y menor."], [{ linea: 4, explicacion: "Dentro del while nunca vuelves a leer x: es un bucle infinito." }, { linea: 2, explicacion: "intentos no aumenta en ningún lugar." }], "¿Qué tiene que cambiar en cada vuelta para que la condición llegue a ser falsa?"),
    "secreto = 7\nintentos = 0\nwhile True:\n    x = int(input())\n    intentos += 1\n    if x == secreto:\n        break\n    print('más alto' if x < secreto else 'más bajo')\nprint(intentos)"],
  "fun-01": [0.3, "def es_primo(n):\n    for d in range(2, n):\n        if n % d == 0:\n            print(False)\n    print(True)",
    R(35, "La función imprime en vez de devolver, y no cubre n < 2.", ["Recorres posibles divisores."], [{ linea: 4, explicacion: "print no devuelve nada: quien llame recibe None." }, { linea: 1, explicacion: "Con n = 1 la función dice que es primo." }], "¿Qué palabra hace que una función entregue un valor y termine?"),
    "def es_primo(n):\n    if n < 2:\n        return False\n    d = 2\n    while d * d <= n:\n        if n % d == 0:\n            return False\n        d += 1\n    return True"],
  "fun-02": [0.05, "def maximo(a, b, c):\n    if a > b and a > c:\n        return a\n    elif b > c:\n        return b\n    return c",
    R(75, "Funciona casi siempre; falla con empates.", ["No usas max().", "Devuelves con return."], [{ linea: 2, explicacion: "Con a = b = 5 y c = 1 devuelve c." }], "Prueba con dos valores iguales y mayores que el tercero."),
    "def maximo(a, b, c):\n    m = a\n    if b > m:\n        m = b\n    if c > m:\n        m = c\n    return m"],
  "lis-01": [0.25, "def promedio_sin_extremos(notas):\n    notas.remove(max(notas))\n    notas.remove(min(notas))\n    return sum(notas) / len(notas)",
    R(50, "Calculas bien el promedio, pero cambias la lista de quien te llamó.", ["Quitas una sola ocurrencia de cada extremo."], [{ linea: 2, explicacion: "remove modifica la lista original." }, { linea: 1, explicacion: "Falta el caso de menos de 3 notas." }], "¿Cómo trabajarías sobre una copia?"),
    "def promedio_sin_extremos(notas):\n    if len(notas) < 3:\n        return None\n    resto = sorted(notas)[1:-1]\n    return sum(resto) / len(resto)"],
  "lis-02": [0.15, "def unicos(lista):\n    return list(set(lista))",
    R(40, "Quita duplicados, pero el orden se pierde.", ["Devuelves una lista nueva."], [{ linea: 2, explicacion: "set no conserva el orden de aparición." }], "¿Y si recorres la lista y vas guardando lo que ya viste?"),
    "def unicos(lista):\n    vistos = []\n    for x in lista:\n        if x not in vistos:\n            vistos.append(x)\n    return vistos"],
};
const OK = R(100, "¡Resuelto! Cumple todo lo que pide el enunciado.", ["Cumple los criterios del ejercicio."], [], "Prueba con casos límite para estar seguro.");
const TEMA = (id) => ({ var: "variables", cond: "condicionales", buc: "bucles", fun: "funciones", lis: "listas" })[id.split("-")[0]];

// Aleatorio reproducible: el mismo panel cada vez que se siembra.
let semilla = 42;
const azar = () => ((semilla = (semilla * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);

async function usuario({ email, nombre }, rol, password) {
  const b = createClientFromEnv();
  const r = await b.auth.signUp.email({ email, password, name: nombre });
  if (r.error) throw new Error(`${email}: ${r.error.message} (¿ya existe? usa --borrar y borra los usuarios)`);
  const s = await b.auth.signIn.email({ email, password });
  if (s.error) throw new Error(`${email}: ${s.error.message}`);
  const id = (await b.auth.getSession()).data.session.user.id;
  const p = await b.from("perfiles").insert({ nombre, rol });
  if (p.error) throw new Error(`perfil ${email}: ${p.error.message}`);
  return { b, id };
}

// Todas las filas cuelgan del usuario con ON DELETE CASCADE: borrar los usuarios basta (nunca por nombre).
function borrar() {
  const env = process.argv.includes("--env") ? ["--env", process.argv[process.argv.indexOf("--env") + 1]] : [];
  for (const t of [DOCENTE, EN_VIVO, ...ESTUDIANTES]) {
    const r = spawnSync(process.env.AWS_CLI ?? "aws", ["amplifygen3", "backend", "user", "delete", ...env, "--email", t.email, "--yes"],
      { encoding: "utf8" });
    console.log("borrado", t.email, r.status === 0 ? "ok" : "FALLÓ: " + (r.stderr || "").slice(-200));
  }
}

async function sembrar() {
  const password = process.env.DEMO_PASSWORD;
  if (!password || password.length < 12) throw new Error("DEMO_PASSWORD (12+ caracteres)");
  const doc = await usuario(DOCENTE, "docente", password);
  const g = await doc.b.from("grupos").insert({ nombre: "Demo · Programación I" }).select("id, codigo").single();
  if (g.error) throw new Error(`grupo: ${g.error.message}`);
  await usuario(EN_VIVO, "estudiante", password);

  const ahora = Date.now();
  let total = 0;
  for (const e of ESTUDIANTES) {
    const { id } = await usuario(e, "estudiante", password);
    const m = await admin.from("membresias").insert({ grupo_id: g.data.id, estudiante_id: id });
    if (m.error) throw new Error(`membresía: ${m.error.message}`);
    const filas = [];
    for (const [ej, [dif, malo, retroMala, bueno]] of Object.entries(CASOS)) {
      if (azar() > e.nivel + 0.25) continue; // no lo ha intentado
      const fallos = azar() + dif > e.nivel ? (azar() < 0.5 ? 2 : 1) : azar() < 0.3 ? 1 : 0;
      const resuelve = azar() + dif * 1.4 < e.nivel + 0.2;
      const cuando = () => new Date(ahora - Math.floor(azar() * 6 * 86400000)).toISOString();
      for (let k = 0; k < fallos; k++)
        filas.push({ owner_id: id, ejercicio_id: ej, tema: TEMA(ej), codigo: malo, correcto: false,
          puntaje: Math.max(10, retroMala.puntaje - 10 * k), retro: { ...retroMala, puntaje: Math.max(10, retroMala.puntaje - 10 * k) }, created_at: cuando() });
      if (resuelve) filas.push({ owner_id: id, ejercicio_id: ej, tema: TEMA(ej), codigo: bueno, correcto: true, puntaje: 100, retro: OK, created_at: cuando() });
      else if (!fallos) filas.push({ owner_id: id, ejercicio_id: ej, tema: TEMA(ej), codigo: malo, correcto: false, puntaje: retroMala.puntaje, retro: retroMala, created_at: cuando() });
    }
    const r = await admin.from("intentos").insert(filas);
    if (r.error) throw new Error(`intentos: ${r.error.message}`);
    total += filas.length;
  }
  console.log(`listo: grupo «Demo · Programación I» código ${g.data.codigo}; ${ESTUDIANTES.length} estudiantes, ${total} intentos.`);
  console.log(`docente: ${DOCENTE.email} · estudiante en vivo (sin grupo): ${EN_VIVO.email}`);
}

if (process.argv.includes("--borrar")) borrar(); else await sembrar();

