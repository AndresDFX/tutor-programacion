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

// Por ejercicio: dificultad (resta al nivel del estudiante), un intento fallido típico con su retro y la solución
// con la suya. Las retros están ESCRITAS A MANO para la demo (no las generó Bedrock), con el mismo criterio que el
// tutor: nombran el concepto y la línea, nunca la función ni la sintaxis que falta.
const R = (puntaje, resumen, aciertos, problemas, pista) => ({ correcto: puntaje >= 90, puntaje, resumen, aciertos, problemas, pista });
const CASOS = {
  "var-01": [0.05, "base = float(input())\naltura = float(input())\nprint(base * altura)",
    R(70, "Calculas bien el área; falta presentar el resultado como pide el enunciado.",
      ["Conviertes la base y la altura en números con decimales antes de operar.", "La multiplicación de la línea 3 es la fórmula correcta del área."],
      [{ linea: 3, explicacion: "Con 3.5 y 2 tu programa imprime 7.0, y el enunciado pide exactamente dos decimales (7.00)." }],
      "Busca cómo se controla cuántos decimales muestra un número al imprimirlo."),
    "base = float(input())\naltura = float(input())\nprint(f\"{base * altura:.2f}\")",
    R(100, "¡Resuelto! Lees los dos valores, calculas el área y la muestras con dos decimales.",
      ["Conviertes cada entrada en número decimal en las líneas 1 y 2.", "La salida de la línea 3 queda con dos decimales, como 7.00."],
      [], "Para practicar: ¿qué pasaría si el usuario escribe una coma en lugar de un punto decimal?")],
  "var-02": [0.15, "segundos = int(input())\nh = segundos / 3600\nm = segundos / 60\nprint(h, 'h', m, 'min')",
    R(40, "Vas por buen camino con la entrada, pero las horas salen con decimales y faltan los segundos.",
      ["Lees la entrada como número entero en la línea 1."],
      [{ linea: 2, explicacion: "Con 3725 esta división da 1.03…, no 1: el enunciado pide horas completas." },
       { linea: 3, explicacion: "Los minutos deberían salir de lo que sobra después de quitar las horas, no del total." },
       { linea: 4, explicacion: "No se imprimen los segundos restantes." }],
      "Piensa en dos operaciones distintas: una que te diga cuántas veces cabe un número en otro y otra que te diga cuánto sobra."),
    "segundos = int(input())\nh = segundos // 3600\nm = segundos % 3600 // 60\ns = segundos % 60\nprint(f\"{h} h {m} min {s} s\")",
    R(100, "¡Resuelto! Con 3725 tu programa imprime 1 h 2 min 5 s.",
      ["Obtienes horas completas sin decimales.", "Calculas los minutos a partir de lo que sobra de las horas.", "La salida sigue el formato h min s."],
      [], "Para practicar: ¿cómo se vería la salida con 59 segundos?")],
  "cond-01": [0.0, "n = int(input())\nif n / 2 == 0:\n    print('par')\nelse:\n    print('impar')",
    R(50, "La estructura de dos caminos está bien; la condición no distingue pares de impares.",
      ["Usas if/else con las dos salidas exactas: par e impar."],
      [{ linea: 2, explicacion: "Esa división solo da 0 cuando n es 0, así que 4 saldría «impar»." }],
      "¿Qué operación te dice cuánto sobra al repartir n en grupos de dos?"),
    "n = int(input())\nif n % 2 == 0:\n    print('par')\nelse:\n    print('impar')",
    R(100, "¡Resuelto! Distingues pares e impares, también con números negativos.",
      ["La condición de la línea 2 se basa en lo que sobra al dividir entre 2.", "Imprimes exactamente «par» o «impar»."],
      [], "Para practicar: prueba a mano con -3 y con 0.")],
  "cond-02": [0.2, "nota = float(input())\nif nota >= 3.0:\n    print('Aprobado')\nelif nota >= 4.5:\n    print('Excelente')\nelse:\n    print('Reprobado')",
    R(45, "Las condiciones están en un orden que nunca deja llegar a «Excelente», y falta el caso de nota inválida.",
      ["Usas una cadena if/elif/else.", "Los límites 3.0 y 4.5 son inclusivos, como pide el enunciado."],
      [{ linea: 4, explicacion: "Una nota de 4.8 ya entra por la condición de la línea 2, así que esta rama nunca se ejecuta." },
       { linea: 2, explicacion: "Una nota de 7 imprimiría «Aprobado»: no se revisa que esté entre 0 y 5." }],
      "Prueba tu código a mano con 4.8 y con 7. ¿Qué condición debería revisarse primero?"),
    "nota = float(input())\nif nota < 0 or nota > 5:\n    print('Nota inválida')\nelif nota >= 4.5:\n    print('Excelente')\nelif nota >= 3.0:\n    print('Aprobado')\nelse:\n    print('Reprobado')",
    R(100, "¡Resuelto! Validas el rango y las condiciones van de la más exigente a la menos exigente.",
      ["Descartas primero las notas fuera de 0-5.", "4.5 y 3.0 quedan en la categoría correcta."],
      [], "Para practicar: ¿qué imprime tu programa con exactamente 5.0 y con 0.0?")],
  "buc-01": [0.35, "n = int(input())\nsuma = 0\nfor i in range(n):\n    suma += i\nprint(suma)",
    R(60, "Casi: el acumulador y el bucle están bien, pero a la suma le falta un número.",
      ["Inicializas el acumulador en 0 antes del bucle.", "Usas un bucle for en lugar de la fórmula."],
      [{ linea: 3, explicacion: "Con n = 3 este bucle recorre 0, 1 y 2: la suma da 3 en lugar de 6." }],
      "¿Qué números recorre realmente tu bucle si n = 3? ¿Cómo harías que el último fuera n?"),
    "n = int(input())\nsuma = 0\nfor i in range(1, n + 1):\n    suma += i\nprint(suma)",
    R(100, "¡Resuelto! Con n = 3 tu programa suma 1 + 2 + 3 = 6.",
      ["El acumulador empieza en 0.", "El recorrido de la línea 3 incluye n.", "No usas la fórmula de Gauss."],
      [], "Para practicar: ¿qué imprime tu programa si n es 0?")],
  "buc-02": [0.4, "secreto = 7\nintentos = 0\nx = int(input())\nwhile x != secreto:\n    if x < secreto:\n        print('más alto')\n    else:\n        print('más bajo')\nprint(intentos)",
    R(30, "Comparas bien, pero si el primer intento falla el bucle nunca termina y el conteo se queda en 0.",
      ["Comparas el intento con el secreto y das la dirección correcta."],
      [{ linea: 4, explicacion: "Dentro del while el valor de x nunca cambia: con un primer intento de 3 el bucle no termina." },
       { linea: 2, explicacion: "La variable intentos no aumenta en ningún lugar, así que siempre imprime 0." }],
      "¿Qué tiene que pasar en cada vuelta para que la condición del while llegue a ser falsa?"),
    "secreto = 7\nintentos = 0\nwhile True:\n    x = int(input())\n    intentos += 1\n    if x == secreto:\n        break\n    print('más alto' if x < secreto else 'más bajo')\nprint(intentos)",
    R(100, "¡Resuelto! Pides números hasta acertar, orientas al usuario y cuentas los intentos.",
      ["Lees un número nuevo en cada vuelta.", "El contador sube una vez por intento.", "El bucle termina al acertar."],
      [], "Para practicar: ¿cuántos intentos imprime si el usuario acierta a la primera?")],
  "fun-01": [0.3, "def es_primo(n):\n    for d in range(2, n):\n        if n % d == 0:\n            print(False)\n    print(True)",
    R(35, "Recorres bien los divisores, pero la función muestra el resultado en pantalla en vez de entregarlo, y no cubre n < 2.",
      ["Pruebas los posibles divisores desde 2."],
      [{ linea: 4, explicacion: "Mostrar un valor no es lo mismo que entregarlo: quien llame a es_primo(9) recibe None." },
       { linea: 5, explicacion: "Con 9 se mostraría False y después True, porque el recorrido no se detiene." },
       { linea: 1, explicacion: "Con n = 1 la función diría que es primo." }],
      "¿Cómo hace una función para entregarle un resultado a quien la llamó y terminar en ese momento?"),
    "def es_primo(n):\n    if n < 2:\n        return False\n    d = 2\n    while d * d <= n:\n        if n % d == 0:\n            return False\n        d += 1\n    return True",
    R(100, "¡Resuelto! La función entrega True o False y cubre los números menores que 2.",
      ["Descartas n < 2 al principio.", "Solo pruebas divisores hasta la raíz.", "Terminas en cuanto encuentras un divisor."],
      [], "Para practicar: comprueba a mano es_primo(2) y es_primo(25).")],
  "fun-02": [0.05, "def maximo(a, b, c):\n    if a > b and a > c:\n        return a\n    elif b > c:\n        return b\n    return c",
    R(75, "Funciona con tres valores distintos, pero falla cuando hay empates.",
      ["No usas max().", "Entregas el resultado desde la función."],
      [{ linea: 2, explicacion: "Con maximo(5, 5, 1) la línea 2 es falsa y la 4 también, así que devuelve 1." }],
      "Prueba a mano con dos valores iguales y mayores que el tercero. ¿Qué condición deja fuera ese caso?"),
    "def maximo(a, b, c):\n    m = a\n    if b > m:\n        m = b\n    if c > m:\n        m = c\n    return m",
    R(100, "¡Resuelto! Guardas el mayor visto hasta ahora y lo actualizas, así los empates no fallan.",
      ["No usas max().", "Con maximo(5, 5, 1) devuelve 5."],
      [], "Para practicar: ¿cómo lo extenderías a cuatro valores sin repetir tanto código?")],
  "lis-01": [0.25, "def promedio_sin_extremos(notas):\n    notas.remove(max(notas))\n    notas.remove(min(notas))\n    return sum(notas) / len(notas)",
    R(50, "Calculas bien el promedio del resto, pero cambias la lista de quien llama y no cubres listas cortas.",
      ["Quitas una sola ocurrencia de cada extremo.", "Divides entre la cantidad de notas que quedan."],
      [{ linea: 2, explicacion: "Después de llamar a la función, la lista original ya no tiene su nota más alta." },
       { linea: 1, explicacion: "Con [4.0, 3.5] la función no devuelve None, como pide el enunciado." }],
      "¿Cómo podrías quitar los extremos sin tocar la lista que te pasaron?"),
    "def promedio_sin_extremos(notas):\n    if len(notas) < 3:\n        return None\n    resto = sorted(notas)[1:-1]\n    return sum(resto) / len(resto)",
    R(100, "¡Resuelto! No modificas la lista original y cubres el caso de menos de 3 notas.",
      ["Con menos de 3 notas devuelves None.", "Trabajas sobre una lista nueva.", "Quitas solo un extremo de cada lado."],
      [], "Para practicar: ¿qué devuelve con [3.0, 3.0, 3.0]?")],
  "lis-02": [0.15, "def unicos(lista):\n    return list(set(lista))",
    R(40, "Quitas los duplicados, pero no se garantiza el orden de la primera aparición.",
      ["Devuelves una lista nueva."],
      [{ linea: 2, explicacion: "Un conjunto no guarda el orden en que llegaron los elementos: con [3, 1, 3, 2] el resultado puede salir en otro orden." }],
      "¿Y si recorres la lista una vez y decides, elemento por elemento, si ya lo habías visto?"),
    "def unicos(lista):\n    vistos = []\n    for x in lista:\n        if x not in vistos:\n            vistos.append(x)\n    return vistos",
    R(100, "¡Resuelto! Recorres la lista una vez y conservas el orden de la primera aparición.",
      ["Devuelves una lista nueva.", "Con [3, 1, 3, 2] devuelve [3, 1, 2]."],
      [], "Para practicar: piensa qué tan rápido sería con una lista de un millón de elementos.")],
};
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
    for (const [ej, [dif, malo, retroMala, bueno, retroBuena]] of Object.entries(CASOS)) {
      if (azar() > e.nivel + 0.25) continue; // no lo ha intentado
      const fallos = azar() + dif > e.nivel ? (azar() < 0.5 ? 2 : 1) : azar() < 0.3 ? 1 : 0;
      const resuelve = azar() + dif * 1.4 < e.nivel + 0.2;
      const cuando = () => new Date(ahora - Math.floor(azar() * 6 * 86400000)).toISOString();
      for (let k = 0; k < fallos; k++)
        filas.push({ owner_id: id, ejercicio_id: ej, tema: TEMA(ej), codigo: malo, correcto: false,
          puntaje: Math.max(10, retroMala.puntaje - 10 * k), retro: { ...retroMala, puntaje: Math.max(10, retroMala.puntaje - 10 * k) }, created_at: cuando() });
      if (resuelve) filas.push({ owner_id: id, ejercicio_id: ej, tema: TEMA(ej), codigo: bueno, correcto: true, puntaje: 100, retro: retroBuena, created_at: cuando() });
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

