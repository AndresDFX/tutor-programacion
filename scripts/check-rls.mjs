// Prueba de las políticas RLS con usuarios reales por el Data API (no por SQL, que salta RLS).
// Crea 2 estudiantes y 2 docentes de prueba; borra sus filas aquí y los usuarios después (ver la salida "test user:").
//   AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... CHECK_PASSWORD=... node scripts/check-rls.mjs
// Nunca usa las cuentas demo (*@demo.tutor-programacion.example): crea las suyas y no gasta el cupo del evaluador.
// En un despliegue, AWS_REGION debe ser la región del backend (el cliente service_role firma con SigV4).
import { createClient, createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";

const password = process.env.CHECK_PASSWORD;
if (!password) throw new Error("CHECK_PASSWORD");
const admin = createClient(process.env.AMPLIFY_BACKEND_URL, { awsCredentialsProvider: fromNodeProviderChain() });
const fallos = [];
const ok = (cond, msg) => { if (!cond) fallos.push(msg); };

async function usuario(tag, rol) {
  const b = createClientFromEnv();
  const email = `rls-${tag}-${Date.now()}@example.com`;
  console.log("test user:", email);
  for (const r of [await b.auth.signUp.email({ email, password, name: tag }), await b.auth.signIn.email({ email, password })])
    if (r.error) throw new Error(`${tag}: ${r.error.message}`);
  const id = (await b.auth.getSession()).data.session.user.id;
  const p = await b.from("perfiles").insert({ nombre: tag, rol });
  if (p.error) throw new Error(`perfil ${tag}: ${p.error.code} ${p.error.message}`);
  return { b, id };
}

const A = await usuario("estA", "estudiante");
const B = await usuario("estB", "estudiante");
const D = await usuario("docD", "docente");
const E = await usuario("docE", "docente");

// Un estudiante no puede crear grupos; una docente sí.
ok((await A.b.from("grupos").insert({ nombre: "trampa" })).error, "un estudiante creó un grupo");
const g = await D.b.from("grupos").insert({ nombre: "grupo D" }).select("id, codigo").single();
ok(!g.error, `la docente no pudo crear su grupo: ${g.error?.message}`);

// Nadie puede escribir intentos ni membresías por el Data API (solo el servidor).
ok((await A.b.from("intentos").insert({ owner_id: A.id, ejercicio_id: "var-01", tema: "variables", codigo: "x",
  correcto: true, puntaje: 100, retro: {} })).error, "un estudiante escribió su propio intento (podría ponerse 100)");
ok((await A.b.from("membresias").insert({ grupo_id: g.data.id, estudiante_id: A.id })).error,
  "un estudiante se metió a un grupo sin pasar por el código");

// Datos del servidor: A está en el grupo de D; A tiene un intento; B no está en ningún grupo y tiene otro.
const ins = [];
await admin.from("membresias").insert({ grupo_id: g.data.id, estudiante_id: A.id });
for (const [who, p] of [[A, 40], [B, 90]]) {
  const r = await admin.from("intentos").insert({ owner_id: who.id, ejercicio_id: "buc-01", tema: "bucles", codigo: "x",
    correcto: false, puntaje: p, retro: {} }).select("id").single();
  if (r.error) throw new Error(`admin insert: ${r.error.message}`);
  ins.push(r.data.id);
}
try {
  const ver = async (who, tabla, col = "id") => (await who.b.from(tabla).select(col)).data?.length ?? 0;
  ok((await ver(A, "intentos")) === 1, "A no ve exactamente su intento");
  ok((await ver(B, "intentos")) === 1, "B ve intentos ajenos");
  ok((await ver(D, "intentos")) === 1, "la docente D no ve (solo) el intento de su estudiante A");
  ok((await ver(E, "intentos")) === 0, "la docente E ve intentos de estudiantes que no son suyos");
  ok((await ver(D, "perfiles")) === 2, "D debería ver su perfil y el de A");
  ok((await ver(E, "perfiles")) === 1, "E ve perfiles ajenos");
  ok((await ver(E, "grupos")) === 0, "E ve el grupo de D");
  ok((await ver(A, "grupos")) === 1, "A no ve el nombre de su grupo");
  ok((await ver(B, "grupos")) === 0, "B ve un grupo al que no pertenece");
  ok((await ver(A, "grupos", "codigo")) === 1, "A no lee su grupo");
  const anon = createClientFromEnv();
  for (const t of ["intentos", "perfiles", "grupos", "membresias"]) {
    const r = await anon.from(t).select("*");
    ok(r.error || (r.data?.length ?? 0) === 0, `anon lee ${t}`);
  }
} finally {
  for (const id of ins) await admin.from("intentos").delete().eq("id", id);
  await admin.from("grupos").delete().eq("id", g.data.id);
}
console.log(fallos.length ? "FALLOS:\n  " + fallos.join("\n  ") : "RLS OK");
process.exitCode = fallos.length ? 1 : 0;
