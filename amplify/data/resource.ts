import { a, defineData, type ClientSchema } from "@aws-amplify/backend";
import { revisar } from "../functions/revisar/resource";

/**
 * - `Intento`: lo que envió el estudiante y la retroalimentación recibida. Solo el dueño lo lee.
 * - `revisarCodigo`: consulta que llama a la función `revisar` (Bedrock). Devuelve la retroalimentación como JSON
 *   en texto; el cliente la valida y la guarda como `Intento`.
 */
const schema = a.schema({
  Intento: a
    .model({
      ejercicioId: a.string().required(),
      tema: a.string().required(),
      codigo: a.string().required(),
      correcto: a.boolean().required(),
      puntaje: a.integer().required(),
      retro: a.json().required(),
    })
    .authorization((allow) => [allow.owner()]),

  revisarCodigo: a
    .query()
    .arguments({
      ejercicioId: a.string().required(),
      codigo: a.string().required(),
    })
    .returns(a.json())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(revisar)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: { defaultAuthorizationMode: "userPool" },
});
