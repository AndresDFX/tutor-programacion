import { NextResponse } from "next/server";
import { porId } from "@/lib/ejercicios";
import { esPlantilla } from "@/lib/prompt";
import { RETRO_SIN_CAMBIOS, leerResultado } from "@/lib/retro";
import { adminDb, usuarioActual } from "@/lib/servidor";
import { revisarConTutor } from "@/lib/tutor";

const MAX_CODIGO = 4000;
const LIMITE_DIARIO = Number(process.env.LIMITE_DIARIO ?? 30);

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

  // Cupo diario por usuario: la URL es pública y Bedrock se paga por uso.
  const db = adminDb();
  const desde = new Date();
  desde.setUTCHours(0, 0, 0, 0);
  const { count, error: errCupo } = await db
    .from("intentos")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", usuario.id)
    .gte("created_at", desde.toISOString());
  if (errCupo) {
    console.error(JSON.stringify({ evento: "error_cupo", codigo: errCupo.code, msg: errCupo.message }));
    return error("No pude comprobar tu cupo. Intenta en un minuto.", 503);
  }
  if ((count ?? 0) >= LIMITE_DIARIO) {
    return error(`Llegaste al límite de ${LIMITE_DIARIO} revisiones de hoy. Vuelve mañana.`, 429);
  }

  let crudo: unknown;
  try {
    crudo = await revisarConTutor(ej, codigo);
  } catch (e) {
    console.error(JSON.stringify({ evento: "error_bedrock", nombre: (e as Error).name, msg: (e as Error).message }));
    return error("El tutor no está disponible en este momento. Intenta en un minuto.", 503);
  }
  const r = leerResultado({ retro: crudo });
  if (!r.ok) return error("El tutor no devolvió una revisión válida. Intenta de nuevo.", 502);

  const { error: errIns } = await db.from("intentos").insert({
    owner_id: usuario.id,
    ejercicio_id: ej.id,
    tema: ej.tema,
    codigo,
    correcto: r.retro.correcto,
    puntaje: r.retro.puntaje,
    retro: r.retro,
  });
  if (errIns) console.error(JSON.stringify({ evento: "error_guardar", codigo: errIns.code, msg: errIns.message }));

  return NextResponse.json({ retro: r.retro, guardado: !errIns });
}
