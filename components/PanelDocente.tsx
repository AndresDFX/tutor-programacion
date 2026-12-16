"use client";
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { backend } from "@/lib/backend";
import { EJERCICIOS, porId } from "@/lib/ejercicios";
import { leerResultado } from "@/lib/retro";
import { VistaRetro } from "./VistaRetro";
import { uno } from "@/lib/uno";

type Grupo = { id: number; nombre: string; codigo: string };
type Miembro = { estudiante_id: string; perfiles: { nombre: string } | null };
type Intento = {
  id: number;
  owner_id: string;
  ejercicio_id: string;
  puntaje: number;
  correcto: boolean;
  codigo: string;
  retro: unknown;
  created_at: string;
};

/**
 * Panel del docente: sus grupos (con el código para compartir), una matriz estudiante × ejercicio con el mejor
 * puntaje, los temas donde el grupo más falla y el detalle de cada intento (código + retroalimentación).
 * Todo se lee con la sesión del docente: las políticas RLS solo le devuelven sus grupos y sus estudiantes.
 */
export function PanelDocente() {
  const [grupos, setGrupos] = useState<Grupo[]>([]);
  const [sel, setSel] = useState<number | null>(null);
  const [nuevo, setNuevo] = useState("");
  const [error, setError] = useState("");

  const cargarGrupos = useCallback(async () => {
    const { data, error } = await backend().from("grupos").select("id, nombre, codigo").order("created_at");
    if (error) setError("No pude cargar tus grupos.");
    const gs = (data as Grupo[]) ?? [];
    setGrupos(gs);
    setSel((s) => s ?? gs[0]?.id ?? null);
  }, []);
  useEffect(() => {
    void cargarGrupos();
  }, [cargarGrupos]);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    const { data, error } = await backend().from("grupos").insert({ nombre: nuevo.trim() }).select("id").single();
    if (error) {
      setError("No pude crear el grupo.");
      console.warn("grupo", error.code, error.message);
      return;
    }
    setNuevo("");
    setSel((data as { id: number }).id);
    void cargarGrupos();
  };

  const grupo = grupos.find((g) => g.id === sel);

  return (
    <section className="panel">
      <div className="barra">
        <div className="grupos">
          {grupos.map((g) => (
            <button key={g.id} className={"pestana" + (g.id === sel ? " activa" : "")} onClick={() => setSel(g.id)}>
              {g.nombre}
            </button>
          ))}
        </div>
        <form className="unirse crear" onSubmit={crear}>
          <input
            value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Nombre del grupo nuevo"
            aria-label="Nombre del grupo nuevo"
            maxLength={80}
          />
          <button className="secundario" disabled={!nuevo.trim()}>
            Crear grupo
          </button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
      {grupos.length === 0 && (
        <p className="suave">
          Crea tu primer grupo. Te daré un código de 6 caracteres para que tus estudiantes se unan desde su cuenta.
        </p>
      )}
      {grupo && <DetalleGrupo key={grupo.id} grupo={grupo} />}
    </section>
  );
}

function DetalleGrupo({ grupo }: { grupo: Grupo }) {
  const [miembros, setMiembros] = useState<Miembro[]>([]);
  const [intentos, setIntentos] = useState<Intento[]>([]);
  const [abierto, setAbierto] = useState<{ est: string; ej: string } | null>(null);

  useEffect(() => {
    void (async () => {
      const b = backend();
      const { data: m } = await b.from("membresias").select("estudiante_id, perfiles(nombre)").eq("grupo_id", grupo.id);
      const ms = ((m ?? []) as { estudiante_id: string; perfiles: unknown }[]).map((x) => ({
        estudiante_id: x.estudiante_id,
        perfiles: uno<{ nombre: string }>(x.perfiles),
      }));
      setMiembros(ms);
      if (!ms.length) return setIntentos([]);
      const { data: i } = await b
        .from("intentos")
        .select("id, owner_id, ejercicio_id, puntaje, correcto, codigo, retro, created_at")
        .in(
          "owner_id",
          ms.map((x) => x.estudiante_id),
        )
        .order("created_at", { ascending: false })
        .limit(2000);
      setIntentos((i as Intento[]) ?? []);
    })();
  }, [grupo.id]);

  const mejor = useMemo(() => {
    const m = new Map<string, { puntaje: number; correcto: boolean; n: number }>();
    for (const i of intentos) {
      const k = `${i.owner_id}|${i.ejercicio_id}`;
      const p = m.get(k);
      m.set(k, {
        puntaje: Math.max(p?.puntaje ?? 0, i.puntaje),
        correcto: (p?.correcto ?? false) || i.correcto,
        n: (p?.n ?? 0) + 1,
      });
    }
    return m;
  }, [intentos]);

  // Temas con más intentos sin resolver: dónde reforzar la próxima clase.
  const dificiles = useMemo(() => {
    const t = new Map<string, { intentos: number; fallidos: number }>();
    for (const i of intentos) {
      const tema = porId(i.ejercicio_id)?.tema ?? "?";
      const x = t.get(tema) ?? { intentos: 0, fallidos: 0 };
      x.intentos++;
      if (!i.correcto) x.fallidos++;
      t.set(tema, x);
    }
    return [...t.entries()].sort((a, b) => b[1].fallidos - a[1].fallidos).slice(0, 3);
  }, [intentos]);

  const detalle = abierto ? intentos.filter((i) => i.owner_id === abierto.est && i.ejercicio_id === abierto.ej) : [];

  return (
    <>
      <p className="codigo-grupo">
        Código para tus estudiantes: <b>{grupo.codigo}</b>{" "}
        <button className="link" onClick={() => navigator.clipboard.writeText(grupo.codigo)}>
          copiar
        </button>
      </p>
      {miembros.length === 0 ? (
        <p className="suave">Aún no hay estudiantes en este grupo. Comparte el código para que se unan.</p>
      ) : (
        <>
          <div className="resumen">
            <span>
              <b>{miembros.length}</b> estudiantes
            </span>
            <span>
              <b>{intentos.length}</b> revisiones
            </span>
            {dificiles.length > 0 && (
              <span>
                Temas a reforzar:{" "}
                {dificiles.map(([tema, x]) => `${tema} (${x.fallidos}/${x.intentos} sin resolver)`).join(" · ")}
              </span>
            )}
          </div>
          <div className="matriz-scroll">
            <table className="matriz">
              <thead>
                <tr>
                  <th>Estudiante</th>
                  <th>Resueltos</th>
                  {EJERCICIOS.map((e) => (
                    <th key={e.id} className="ej" title={e.enunciado}>
                      {e.titulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {miembros.map((m) => {
                  const res = EJERCICIOS.filter((e) => mejor.get(`${m.estudiante_id}|${e.id}`)?.correcto).length;
                  return (
                    <tr key={m.estudiante_id}>
                      <td>{m.perfiles?.nombre ?? "(sin nombre)"}</td>
                      <td>
                        {res}/{EJERCICIOS.length}
                      </td>
                      {EJERCICIOS.map((e) => {
                        const x = mejor.get(`${m.estudiante_id}|${e.id}`);
                        return (
                          <td key={e.id}>
                            {x ? (
                              <button
                                className={"celda " + (x.correcto ? "bien" : x.puntaje >= 50 ? "medio" : "mal")}
                                onClick={() => setAbierto({ est: m.estudiante_id, ej: e.id })}
                                title={`${x.correcto ? "Resuelto" : "Sin resolver"} · ${x.n} intento(s)`}
                              >
                                {x.correcto ? `✓ ${x.puntaje}` : x.puntaje}
                              </button>
                            ) : (
                              <span className="suave">·</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {abierto && (
        <section className="detalle">
          <button className="link" onClick={() => setAbierto(null)}>
            Cerrar
          </button>
          <h3>
            {miembros.find((m) => m.estudiante_id === abierto.est)?.perfiles?.nombre} · {porId(abierto.ej)?.titulo}
          </h3>
          {detalle.map((i) => {
            const r = leerResultado({ retro: i.retro });
            return (
              <Fragment key={i.id}>
                <p className="suave">{new Date(i.created_at).toLocaleString("es-CO")}</p>
                <pre className="codigo">{i.codigo}</pre>
                {r.ok && <VistaRetro retro={r.retro} />}
              </Fragment>
            );
          })}
        </section>
      )}
    </>
  );
}
