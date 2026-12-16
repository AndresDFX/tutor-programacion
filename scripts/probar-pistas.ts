// Regresión de las pistas: manda a Bedrock, con el MISMO prompt de la app, los casos de tests/casos-pistas.json
// (el error y la versión correcta de cada ejercicio) y marca las pistas que nombran algo de su lista «prohibido».
// No toca la base de datos ni crea usuarios (ni usa las cuentas demo: va directo a Bedrock). La revisión humana de cada pista sigue siendo obligatoria.
//
//   AWS_PROFILE=... npx tsx scripts/probar-pistas.ts [--solo var-01,lis-02] [--salida resultado.json] [--filtro]
// --filtro pasa cada respuesta por el filtro del servidor (lib/prohibidos.ts), igual que app/api/revisar.
import { readFileSync, writeFileSync } from "node:fs";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { porId } from "../lib/ejercicios";
import { ESQUEMA, SISTEMA, armarPrompt, esPlantilla } from "../lib/prompt";
import { aplicarFiltro } from "../lib/prohibidos";
import { RETRO_SIN_CAMBIOS, leerResultado, tituloRetro, type Retro } from "../lib/retro";

type Caso = { ejercicio: string; error: string; correcto: string; prohibido: string[]; produccion: string; limite?: boolean };
const arg = (n: string) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined);
const casos = JSON.parse(readFileSync(new URL("../tests/casos-pistas.json", import.meta.url), "utf8")) as Caso[];
const solo = arg("--solo")?.split(",");
const modelo = process.env.BEDROCK_MODEL_ID ?? "us.anthropic.claude-haiku-4-5-20251001-v1:0";
const br = new BedrockRuntimeClient({ region: process.env.BEDROCK_REGION ?? "us-east-1" });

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
      inferenceConfig: { maxTokens: 900, temperature: 0.2 },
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
  const b = (r.output?.message?.content ?? []).find((c) => "toolUse" in c && c.toolUse);
  const res = leerResultado({ retro: b && "toolUse" in b ? b.toolUse?.input : null });
  if (!res.ok) throw new Error(res.error);
  return res.retro;
}

async function main() {
  const filas: unknown[] = [];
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
      filas.push({ ejercicio: c.ejercicio, tipo, puntaje: retro.puntaje, titulo: tituloRetro(retro), nombra, retro });
      console.log(
        `\n== ${c.ejercicio} · ${tipo} · ${retro.puntaje} · ${tituloRetro(retro)}${nombra.length ? " · ⚠ nombra: " + nombra.join(", ") : ""}${accion}`,
      );
      console.log(`  RESUMEN: ${retro.resumen}`);
      for (const a of retro.aciertos) console.log(`  + ${a}`);
      for (const p of retro.problemas) console.log(`  - [${p.linea}] ${p.explicacion}`);
      console.log(`  PISTA: ${retro.pista}`);
    }
  }
  const salida = arg("--salida");
  if (salida) writeFileSync(salida, JSON.stringify(filas, null, 2));
}

void main();
