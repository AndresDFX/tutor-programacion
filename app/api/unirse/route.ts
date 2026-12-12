import { NextResponse } from "next/server";
import { adminDb, usuarioActual } from "@/lib/servidor";

/** Un estudiante se une a un grupo con el código que le dio su docente. Los códigos no son públicos: solo el
 *  servidor (service_role) puede buscarlos, así nadie lista los grupos de otros. */
export async function POST(req: Request) {
  const usuario = await usuarioActual();
  if (!usuario) return NextResponse.json({ error: "Inicia sesión primero." }, { status: 401 });
  const codigo = String(((await req.json().catch(() => ({}))) as { codigo?: string }).codigo ?? "")
    .trim()
    .toUpperCase();
  if (!/^[0-9A-F]{6}$/.test(codigo)) return NextResponse.json({ error: "El código tiene 6 caracteres." }, { status: 400 });

  const db = adminDb();
  const { data: grupo } = await db.from("grupos").select("id, nombre, docente_id").eq("codigo", codigo).maybeSingle();
  if (!grupo) return NextResponse.json({ error: "No encontré un grupo con ese código." }, { status: 404 });
  if (grupo.docente_id === usuario.id) {
    return NextResponse.json({ error: "Ese grupo es tuyo: eres su docente." }, { status: 400 });
  }
  const { error } = await db
    .from("membresias")
    .upsert({ grupo_id: grupo.id, estudiante_id: usuario.id }, { onConflict: "grupo_id,estudiante_id", ignoreDuplicates: true });
  if (error) {
    console.error(JSON.stringify({ evento: "error_unirse", codigo: error.code, msg: error.message }));
    return NextResponse.json({ error: "No pude unirte al grupo. Intenta de nuevo." }, { status: 503 });
  }
  return NextResponse.json({ grupo: grupo.nombre });
}
