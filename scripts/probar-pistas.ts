// Regresión de las pistas: manda a Bedrock, con el MISMO prompt de la app, los casos de tests/casos-pistas.json
// (el error y la versión correcta de cada ejercicio) y marca las pistas que nombran algo de su lista «prohibido».
// No toca la base de datos ni crea usuarios (ni usa las cuentas demo: va directo a Bedrock). La revisión humana de cada pista sigue siendo obligatoria.
//
//   AWS_PROFILE=... npx tsx scripts/probar-pistas.ts [--solo var-01,lis-02] [--salida resultado.json] [--filtro] [--veces 3]
// --veces N repite cada caso N veces y al final resume si `correcto` y la banda del puntaje cambiaron entre corridas.
// --filtro pasa cada respuesta por el filtro del servidor (lib/prohibidos.ts), igual que app/api/revisar.
import { readFileSync, writeFileSync } from "node:fs";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { porId } from "../lib/ejercicios";
import { ESQUEMA, SISTEMA, armarPrompt, esPlantilla } from "../lib/prompt";
import { aplicarFiltro } from "../lib/prohibidos";
import { RETRO_SIN_CAMBIOS, calificar, tituloRetro, type Retro } from "../lib/retro";

type Caso = { ejercicio: string; error: string; correcto: string; prohibido: string[]; produccion: string; limite?: boolean };
const arg = (n: string) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined);
const casos = JSON.parse(readFileSync(new URL("../tests/casos-pistas.json", import.meta.url), "utf8")) as Caso[];
const solo = arg("--solo")?.split(",");
const modelo = process.env.BEDROCK_MODEL_ID ?? "us.anthropic.claude-haiku-4-5-20251001-v1:0";
const br = new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION ?? "us-east-1" });

const uso: { entrada: number; salida: number; stop: string }[] = [];
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function revisar(id: string, codigo: string, evitar: string[] = []): Promise<Retro> {
  const ej = porId(id)!;
  if (esPlantilla(ej, codigo)) return RETRO_SIN_CAMBIOS;
  await espera(4000); // el cupo de Bedrock por minuto es bajo
  const r = await br.send(
    new ConverseCommand({
      modelId: modelo,
      system: [{ text: SISTEMA }],
      messages: [{ role: "user", content: [{ text: armarPrompt(ej, codigo, evitar) }] }],
      inferenceConfig: { maxTokens: 1500, temperature: 0 },
      toolConfig: {
        tools: [
          {
            toolSpec: {
              name: "retroalimentacion",
              description: "Entrega la retroalimentación estructurada del código",
              inputSchema: { json: ESQUEMA as never },
            },
          },
        ],
        toolChoice: { tool: { name: "retroalimentacion" } },
      },
    }),
  );
  uso.push({ entrada: r.usage?.inputTokens ?? 0, salida: r.usage?.outputTokens ?? 0, stop: r.stopReason ?? "" });
  const b = (r.output?.message?.content ?? []).find((c) => "toolUse" in c && c.toolUse);
  const res = calificar(ej, b && "toolUse" in b ? b.toolUse?.input : null);
  if (!res.ok) throw new Error(res.error);
  return res.retro;
}

async function main() {
  const veces = Number(arg("--veces") ?? 1);
  const filas: { ejercicio: string; tipo: string; corrida: number; puntaje: number; titulo: string; correcto: boolean; retro: Retro }[] = [];
  for (let corrida = 1; corrida <= veces; corrida++)
  // los casos «limite» repiten el código de otro caso: solo guardan la pista de producción para tests/prohibidos.test.ts
  for (const c of casos.filter((c) => !c.limite).filter((c) => !solo || solo.includes(c.ejercicio))) {
    for (const tipo of ["error", "correcto"] as const) {
      let retro = await revisar(c.ejercicio, c[tipo]);
      let accion = "";
      if (process.argv.includes("--filtro")) {
        const f = await aplicarFiltro(retro, c.ejercicio, c[tipo], (ev) => revisar(c.ejercicio, c[tipo], ev));
        retro = f.retro;
        accion = (f.accion === "limpia" ? "" : ` · filtro: ${f.accion} (${f.terminos.join(", ")})`) +
          (f.aciertosQuitados.length ? ` · aciertos de la plantilla quitados: ${f.aciertosQuitados.join(" | ")}` : "");
      }
      const texto = [retro.resumen, ...retro.problemas.map((p) => p.explicacion), retro.pista].join(" ").toLowerCase();
      const nombra = tipo === "error" ? c.prohibido.filter((p) => texto.includes(p.toLowerCase())) : [];
      filas.push({ ejercicio: c.ejercicio, tipo, corrida, puntaje: retro.puntaje, titulo: tituloRetro(retro), correcto: retro.correcto, retro });
      const malos = [...(retro.criterios ?? []).filter((x) => !x.cumple).map((x) => "✗ " + x.criterio),
        ...(retro.casos ?? []).filter((x) => !x.coincide).map((x) => `✗ ${x.entrada} → ${x.obtenida} (se espera ${x.esperada})`)];
      console.log(
        `\n== [${corrida}] ${c.ejercicio} · ${tipo} · ${retro.ejecucion ?? ""} · ${retro.puntaje} · ${tituloRetro(retro)}${nombra.length ? " · ⚠ nombra: " + nombra.join(", ") : ""}${accion}`,
      );
      for (const m of malos) console.log(`  ${m}`);
      if (tipo === "error" && retro.correcto) console.log("  ⚠ FALSO RESUELTO: el caso con error salió correcto");
      console.log(`  RESUMEN: ${retro.resumen}`);
      for (const a of retro.aciertos) console.log(`  + ${a}`);
      for (const p of retro.problemas) console.log(`  - [${p.linea}] ${p.explicacion}`);
      console.log(`  PISTA: ${retro.pista}`);
    }
  }
  if (veces > 1) {
    console.log("\n== Estabilidad entre corridas (banda = título de la RUBRICA)");
    const grupos = new Map<string, typeof filas>();
    for (const f of filas) grupos.set(`${f.ejercicio} · ${f.tipo}`, [...(grupos.get(`${f.ejercicio} · ${f.tipo}`) ?? []), f]);
    for (const [k, fs] of grupos) {
      const estable = new Set(fs.map((f) => f.correcto)).size === 1 && new Set(fs.map((f) => f.titulo)).size === 1;
      console.log(`${estable ? "  " : "⚠ "}${k}: ${fs.map((f) => `${f.correcto ? "✓" : "✗"}${f.puntaje}`).join(" / ")} · ${[...new Set(fs.map((f) => f.titulo))].join(" | ")}`);
    }
  }
  if (uso.length) {
    const max = (k: "entrada" | "salida") => Math.max(...uso.map((u) => u[k]));
    const prom = (k: "entrada" | "salida") => Math.round(uso.reduce((a, u) => a + u[k], 0) / uso.length);
    console.log(`\n== Tokens: ${uso.length} llamadas · entrada prom ${prom("entrada")} máx ${max("entrada")} · salida prom ${prom("salida")} máx ${max("salida")} · cortadas por max_tokens: ${uso.filter((u) => u.stop === "max_tokens").length}`);
  }
  const salida = arg("--salida");
  if (salida) writeFileSync(salida, JSON.stringify(filas, null, 2));
}

void main();
