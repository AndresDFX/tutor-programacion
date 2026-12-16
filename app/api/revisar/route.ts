import { NextResponse } from "next/server";
import { porId } from "@/lib/ejercicios";
import { esPlantilla } from "@/lib/prompt";
import { RETRO_SIN_CAMBIOS, calificar } from "@/lib/retro";
import { adminDb, usuarioActual } from "@/lib/servidor";
import { aplicarFiltro } from "@/lib/prohibidos";
import { decidirCupo, inicioDiaBogota, limitesDelEntorno } from "@/lib/cupo";
import { revisarConTutor } from "@/lib/tutor";

const MAX_CODIGO = 4000;

const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });

export async function POST(req: Request) {
  const usuario = await usuarioActual();
  if (!usuario) return error("Inicia sesión para pedir revisión.", 401);

  const cuerpo = (await req.json().catch(() => null)) as { ejercicioId?: string; codigo?: string } | null;
  const ej = porId(String(cuerpo?.ejercicioId ?? ""));
  const codigo = String(cuerpo?.codigo ?? "");
  if (!ej) return error("Ese ejercicio no existe.", 400);
  if (!codigo.trim()) return error("Escribe algo de código antes de pedir revisión.", 400);
  if (codigo.length > MAX_CODIGO) return error(`El código supera ${MAX_CODIGO} caracteres.`, 400);

  // La plantilla sin tocar no gasta Bedrock, ni el cupo, ni se guarda como intento.
  if (esPlantilla(ej, codigo)) return NextResponse.json({ retro: RETRO_SIN_CAMBIOS, guardado: false });

  // Cupo diario por usuario: la URL es pública y Bedrock se paga por uso. El día es el de Colombia (lib/cupo.ts).
  const db = adminDb();
  const desde = inicioDiaBogota();
  // Por usuario (30; 50 las cuentas demo) y un tope global para toda la app: ver lib/cupo.ts
  const [mios, todos] = await Promise.all([
    db.from("intentos").select("id", { count: "exact", head: true }).eq("owner_id", usuario.id).gte("created_at", desde.toISOString()),
    db.from("intentos").select("id", { count: "exact", head: true }).gte("created_at", desde.toISOString()),
  ]);
  const errCupo = mios.error ?? todos.error;
  if (errCupo) {
    console.error(JSON.stringify({ evento: "error_cupo", codigo: errCupo.code, msg: errCupo.message }));
    return error("No pude comprobar tu cupo. Intenta en un minuto.", 503);
  }
  const cupo = decidirCupo({ email: usuario.email, usadosUsuario: mios.count ?? 0, usadosGlobal: todos.count ?? 0,
    limites: limitesDelEntorno() });
  if (!cupo.permitido) {
    if ((todos.count ?? 0) >= limitesDelEntorno().global) console.log(JSON.stringify({ evento: "tope_global", usados: todos.count }));
    return error(cupo.mensaje, 429);
  }

  let crudo: unknown;
  try {
    crudo = await revisarConTutor(ej, codigo);
  } catch (e) {
    console.error(JSON.stringify({ evento: "error_bedrock", nombre: (e as Error).name, msg: (e as Error).message }));
    return error("El tutor no está disponible en este momento. Intenta en un minuto.", 503);
  }
  // correcto y puntaje los calcula el servidor a partir del veredicto del modelo (lib/retro.ts, puntuar)
  const r = calificar(ej, crudo);
  if (!r.ok) return error("El tutor no devolvió una revisión válida. Intenta de nuevo.", 502);

  // Filtro del servidor (lib/prohibidos.ts): si la retro nombra lo que falta, un reintento diciéndole qué evitar; si
  // aún lo nombra, se quitan esas frases. Gasta como mucho una llamada más y el cupo cuenta un solo intento.
  const f = await aplicarFiltro(r.retro, ej.id, codigo, async (evitar) => {
    const otra = calificar(ej, await revisarConTutor(ej, codigo, evitar));
    return otra.ok ? otra.retro : null;
  });
  if (f.accion !== "limpia" || f.aciertosQuitados.length) {
    // Solo el ejercicio, los términos y cuántos aciertos se quitaron: nunca el código del estudiante
    console.log(JSON.stringify({ evento: "filtro_pistas", ejercicioId: ej.id, terminos: f.terminos, accion: f.accion,
      aciertosQuitados: f.aciertosQuitados.length }));
  }
  const retro = f.retro;

  const { error: errIns } = await db.from("intentos").insert({
    owner_id: usuario.id,
    ejercicio_id: ej.id,
    tema: ej.tema,
    codigo,
    correcto: retro.correcto,
    puntaje: retro.puntaje,
    retro,
  });
  if (errIns) console.error(JSON.stringify({ evento: "error_guardar", codigo: errIns.code, msg: errIns.message }));

  return NextResponse.json({ retro, guardado: !errIns });
}
