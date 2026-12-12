import "server-only";
import { cookies } from "next/headers";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

const URL_BACKEND = () => process.env.AMPLIFY_BACKEND_URL!;

/** Usuario de la petición (por la cookie de sesión), o null. */
export async function usuarioActual(): Promise<{ id: string; email: string } | null> {
  const auth = createServerAuth({
    baseUrl: `${URL_BACKEND()}/auth`,
    publishableKey: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
    cookies: await cookies(),
  });
  const { data } = await auth.getUser();
  const u = data?.user as { id?: string; email?: string } | null | undefined;
  return u?.id ? { id: u.id, email: u.email ?? "" } : null;
}

/** Cliente service_role (salta RLS). Solo en el servidor, solo para escribir intentos y membresías. */
let admin: ReturnType<typeof createClient> | undefined;
export function adminDb() {
  if (!admin) admin = createClient(URL_BACKEND(), { awsCredentialsProvider: fromNodeProviderChain() });
  return admin;
}
