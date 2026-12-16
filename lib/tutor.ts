import "server-only";
import { BedrockRuntimeClient, ConverseCommand } from "@aws-sdk/client-bedrock-runtime";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import type { Ejercicio } from "./ejercicios";
import { ESQUEMA, SISTEMA, armarPrompt } from "./prompt";

let cliente: BedrockRuntimeClient | undefined;
const bedrock = () =>
  (cliente ??= new BedrockRuntimeClient({
    region: process.env.BEDROCK_REGION ?? "us-east-1",
    credentials: fromNodeProviderChain(),
  }));

// La integración de Amplify (connect bedrock --arn <perfil us.>) define BEDROCK_MODEL_ID.
export const modelo = () => process.env.BEDROCK_MODEL_ID ?? process.env.AI_MODEL_ID ?? "us.anthropic.claude-haiku-4-5-20251001-v1:0";

export async function revisarConTutor(ej: Ejercicio, codigo: string, evitar: string[] = []) {
  const prompt = armarPrompt(ej, codigo, evitar);
  const t0 = Date.now();
  const r = await bedrock().send(
    new ConverseCommand({
      modelId: modelo(),
      system: [{ text: SISTEMA }],
      messages: [{ role: "user", content: [{ text: prompt }] }],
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
  const bloque = (r.output?.message?.content ?? []).find((c) => "toolUse" in c && c.toolUse);
  const retro = bloque && "toolUse" in bloque ? bloque.toolUse?.input : null;
  console.log(
    JSON.stringify({
      evento: "revision",
      ejercicioId: ej.id,
      ms: Date.now() - t0,
      tokensEntrada: r.usage?.inputTokens,
      tokensSalida: r.usage?.outputTokens,
      stopReason: r.stopReason,
      reintento: evitar.length > 0,
      ok: Boolean(retro),
    }),
  );
  return retro;
}
