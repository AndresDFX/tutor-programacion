import { defineFunction } from "@aws-amplify/backend";

export const MODELO = "us.anthropic.claude-haiku-4-5-20251001-v1:0";

export const revisar = defineFunction({
  name: "revisar",
  entry: "./handler.ts",
  runtime: 22,
  timeoutSeconds: 30,
  memoryMB: 512,
  environment: {
    MODELO,
    LIMITE_DIARIO: "30",
  },
});
