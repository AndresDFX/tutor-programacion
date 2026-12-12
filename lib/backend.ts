"use client";
import { createClient } from "@aws-amplifygen3/backend-client-js";

// Un solo cliente por página, creado al primer uso y solo en el navegador.
// sessionStore 'cookie': la sesión queda en una cookie del propio dominio, así las rutas /api la leen con
// createServerAuth (en token mode, el modo de un backend desplegado, el servidor no vería al usuario).
let client: ReturnType<typeof createClient> | undefined;

export function backend() {
  if (!client) {
    client = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!, {
      auth: { sessionStore: "cookie" },
    });
  }
  return client;
}
