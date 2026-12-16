/**
 * Catálogo de ejercicios. Lo usan la web (para mostrarlos) y la función `revisar` (para darle al modelo el enunciado
 * y los criterios). Para añadir un ejercicio basta con agregarlo aquí: no hay base de datos que migrar.
 */
export type Tema = "variables" | "condicionales" | "bucles" | "funciones" | "listas";

export interface Ejercicio {
  id: string;
  tema: Tema;
  titulo: string;
  enunciado: string;
  /** Lo que el revisor debe comprobar. No se muestra al estudiante. */
  criterios: string[];
  /** Código inicial del editor. */
  plantilla: string;
  nivel: 1 | 2 | 3;
  /**
   * Casos de prueba (entrada → salida esperada) que cubren los límites de los criterios. El modelo los recorre uno
   * por uno y un caso que falla impide `correcto`. Llegan al navegador: son ejemplos de uso, no la solución.
   * En los programas con input(), `entrada` son las líneas que escribe el usuario, separadas por « / ».
   */
  casos: { entrada: string; salida: string }[];
}

export const TEMAS: { id: Tema; nombre: string }[] = [
  { id: "variables", nombre: "Variables y tipos" },
  { id: "condicionales", nombre: "Condicionales" },
  { id: "bucles", nombre: "Bucles" },
  { id: "funciones", nombre: "Funciones" },
  { id: "listas", nombre: "Listas" },
];

export const EJERCICIOS: Ejercicio[] = [
  {
    id: "var-01",
    tema: "variables",
    titulo: "Área de un rectángulo",
    enunciado: "Lee la base y la altura (números decimales) con input() e imprime el área con dos decimales (por ejemplo 3.5 y 2 → 7.00).",
    criterios: ["convierte la entrada a float", "calcula base * altura", "imprime con dos decimales (f-string o round)"],
    plantilla: "base = \naltura = \n",
    casos: [{ entrada: "3.5 / 2", salida: "7.00" }, { entrada: "1 / 1", salida: "1.00" }, { entrada: "2.5 / 4", salida: "10.00" }],
    nivel: 1,
  },
  {
    id: "var-02",
    tema: "variables",
    titulo: "Segundos a horas",
    enunciado: "Lee un número entero de segundos e imprime cuántas horas, minutos y segundos son (por ejemplo 3725 → 1 h 2 min 5 s).",
    criterios: ["usa división entera //", "usa módulo %", "convierte la entrada a int", "formato h min s"],
    plantilla: "segundos = int(input())\n",
    casos: [{ entrada: "3725", salida: "1 h 2 min 5 s" }, { entrada: "59", salida: "0 h 0 min 59 s" }, { entrada: "3600", salida: "1 h 0 min 0 s" }],
    nivel: 1,
  },
  {
    id: "cond-01",
    tema: "condicionales",
    titulo: "Par o impar",
    enunciado: "Lee un entero e imprime «par» o «impar».",
    criterios: ["usa % 2", "maneja negativos correctamente", "imprime exactamente par/impar"],
    plantilla: "n = int(input())\n",
    casos: [{ entrada: "4", salida: "par" }, { entrada: "-3", salida: "impar" }, { entrada: "0", salida: "par" }],
    nivel: 1,
  },
  {
    id: "cond-02",
    tema: "condicionales",
    titulo: "Nota en letras",
    enunciado: "Lee una nota de 0.0 a 5.0 e imprime: «Excelente» (≥4.5), «Aprobado» (≥3.0), «Reprobado» (<3.0) o «Nota inválida» fuera del rango.",
    criterios: ["valida el rango 0-5", "orden correcto de las condiciones (elif)", "límites inclusivos 4.5 y 3.0"],
    plantilla: "nota = float(input())\n",
    casos: [{ entrada: "4.5", salida: "Excelente" }, { entrada: "3.0", salida: "Aprobado" }, { entrada: "5.1", salida: "Nota inválida" }],
    nivel: 2,
  },
  {
    id: "buc-01",
    tema: "bucles",
    titulo: "Suma de 1 a n",
    enunciado: "Lee n y usa un bucle para imprimir la suma 1 + 2 + … + n. No uses la fórmula de Gauss.",
    criterios: ["usa for o while", "el rango incluye n", "acumulador inicializado en 0", "no usa la fórmula n*(n+1)/2"],
    plantilla: "n = int(input())\n",
    casos: [{ entrada: "5", salida: "15" }, { entrada: "1", salida: "1" }, { entrada: "0", salida: "0" }],
    nivel: 1,
  },
  {
    id: "buc-02",
    tema: "bucles",
    titulo: "Adivina el número",
    enunciado: "El número secreto es 7. Pide números hasta que el usuario acierte; después de cada intento di «más alto» o «más bajo». Al final imprime cuántos intentos usó.",
    criterios: ["bucle while con condición de salida", "compara mayor/menor", "cuenta intentos", "no hay bucle infinito"],
    plantilla: "secreto = 7\n",
    casos: [{ entrada: "3 / 9 / 7", salida: "más alto / más bajo / 3" }, { entrada: "7", salida: "1" }],
    nivel: 2,
  },
  {
    id: "fun-01",
    tema: "funciones",
    titulo: "Función es_primo",
    enunciado: "Escribe es_primo(n) que devuelva True si n es primo y False si no. Debe funcionar para n < 2.",
    criterios: ["define la función con return (no print)", "n < 2 devuelve False", "busca divisores (hasta n-1 o hasta la raíz: los dos cumplen; la eficiencia no cuenta)", "devuelve bool"],
    plantilla: "def es_primo(n):\n    pass\n",
    casos: [{ entrada: "es_primo(1)", salida: "False" }, { entrada: "es_primo(4)", salida: "False" }, { entrada: "es_primo(7)", salida: "True" }],
    nivel: 2,
  },
  {
    id: "fun-02",
    tema: "funciones",
    titulo: "Máximo de tres",
    enunciado: "Escribe maximo(a, b, c) sin usar max(). Devuelve el mayor de los tres.",
    criterios: ["no usa max()", "devuelve con return", "maneja empates: maximo(5, 5, 1) y maximo(1, 5, 5) devuelven 5"],
    plantilla: "def maximo(a, b, c):\n    pass\n",
    casos: [{ entrada: "maximo(5, 5, 1)", salida: "5" }, { entrada: "maximo(1, 5, 5)", salida: "5" }, { entrada: "maximo(1, 2, 3)", salida: "3" }],
    nivel: 1,
  },
  {
    id: "lis-01",
    tema: "listas",
    titulo: "Promedio sin extremos",
    enunciado: "Escribe promedio_sin_extremos(notas) que quite la nota más alta y la más baja y devuelva el promedio del resto. Si hay menos de 3 notas devuelve None.",
    criterios: ["caso de menos de 3 elementos", "no modifica la lista original", "quita solo una ocurrencia de cada extremo", "divide por la cantidad correcta"],
    plantilla: "def promedio_sin_extremos(notas):\n    pass\n",
    casos: [{ entrada: "promedio_sin_extremos([1, 2, 3, 4])", salida: "2.5" }, { entrada: "promedio_sin_extremos([5, 5, 5])", salida: "5.0" }, { entrada: "promedio_sin_extremos([8, 9])", salida: "None" }],
    nivel: 3,
  },
  {
    id: "lis-02",
    tema: "listas",
    titulo: "Quitar duplicados en orden",
    enunciado: "Escribe unicos(lista) que devuelva una lista nueva sin duplicados, manteniendo el orden de la primera aparición.",
    criterios: ["mantiene el orden", "no usa set() solo (pierde el orden)", "devuelve lista nueva"],
    plantilla: "def unicos(lista):\n    pass\n",
    casos: [{ entrada: "unicos([3, 1, 2, 1, 3])", salida: "[3, 1, 2]" }, { entrada: "unicos([1, 1, 1])", salida: "[1]" }, { entrada: "unicos([])", salida: "[]" }],
    nivel: 2,
  },
];

export const porId = (id: string) => EJERCICIOS.find((e) => e.id === id);
