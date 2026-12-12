"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { backend } from "@/lib/backend";
import { EJERCICIOS, TEMAS, type Ejercicio } from "@/lib/ejercicios";
import { leerResultado, type Retro } from "@/lib/retro";
import type { Perfil } from "./App";
import { VistaRetro } from "./VistaRetro";
import { uno } from "@/lib/uno";

type Intento = { ejercicio_id: string; puntaje: number; correcto: boolean };

export function Estudiante({ perfil }: { perfil: Perfil }) {
  const [actual, setActual] = useState<Ejercicio | null>(null);
  const [intentos, setIntentos] = useState<Intento[]>([]);
  const [grupos, setGrupos] = useState<string[]>([]);

  const cargar = useCallback(async () => {
    const b = backend();
    const [i, g] = await Promise.all([
      b.from("intentos").select("ejercicio_id, puntaje, correcto").eq("owner_id", perfil.id).limit(1000),
      b.from("membresias").select("grupos(nombre)").eq("estudiante_id", perfil.id),
    ]);
    setIntentos((i.data as Intento[]) ?? []);
    setGrupos(((g.data ?? []) as { grupos: unknown }[]).map((m) => uno<{ nombre: string }>(m.grupos)?.nombre ?? "").filter(Boolean));
  }, [perfil.id]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const mejor = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of intentos) m.set(i.ejercicio_id, Math.max(m.get(i.ejercicio_id) ?? 0, i.puntaje));
    return m;
  }, [intentos]);
  const resueltos = new Set(intentos.filter((i) => i.correcto).map((i) => i.ejercicio_id));

  if (actual) return <Editor ej={actual} volver={() => setActual(null)} guardado={cargar} />;

  return (
    <>
      <div className="barra">
        <p className="progreso">
          Resueltos: <b>{resueltos.size}</b> de {EJERCICIOS.length}
          <progress value={resueltos.size} max={EJERCICIOS.length} />
        </p>
        <Unirse grupos={grupos} alUnirse={cargar} />
      </div>
      {TEMAS.map((t) => (
        <section key={t.id}>
          <h2>{t.nombre}</h2>
          <div className="tarjetas">
            {EJERCICIOS.filter((e) => e.tema === t.id).map((e) => (
              <button key={e.id} className="tarjeta" onClick={() => setActual(e)}>
                <span className="titulo">{e.titulo}</span>
                <span className="meta">
                  {"●".repeat(e.nivel)}
                  {mejor.has(e.id) ? ` · mejor: ${mejor.get(e.id)}` : ""}
                  {resueltos.has(e.id) ? " ✅" : ""}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}

function Unirse({ grupos, alUnirse }: { grupos: string[]; alUnirse: () => void }) {
  const [codigo, setCodigo] = useState("");
  const [msg, setMsg] = useState("");
  const unirse = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await fetch("/api/unirse", { method: "POST", body: JSON.stringify({ codigo }) });
    const d = (await r.json().catch(() => ({}))) as { grupo?: string; error?: string };
    setMsg(d.grupo ? `Te uniste a «${d.grupo}».` : (d.error ?? "No se pudo."));
    if (d.grupo) {
      setCodigo("");
      alUnirse();
    }
  };
  return (
    <form className="unirse" onSubmit={unirse}>
      {grupos.length > 0 && <span className="suave">Tus grupos: {grupos.join(", ")}</span>}
      <input
        value={codigo}
        onChange={(e) => setCodigo(e.target.value.toUpperCase())}
        placeholder="Código del grupo"
        maxLength={6}
        aria-label="Código del grupo"
      />
      <button className="secundario" disabled={codigo.length !== 6}>
        Unirme
      </button>
      {msg && <span className="suave">{msg}</span>}
    </form>
  );
}

function Editor({ ej, volver, guardado }: { ej: Ejercicio; volver: () => void; guardado: () => void }) {
  const clave = `borrador:${ej.id}`;
  const [codigo, setCodigo] = useState(ej.plantilla);
  const [cargando, setCargando] = useState(false);
  const [retro, setRetro] = useState<Retro | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const b = localStorage.getItem(clave);
    if (b) setCodigo(b);
  }, [clave]);
  useEffect(() => localStorage.setItem(clave, codigo), [clave, codigo]);

  const revisar = async () => {
    setCargando(true);
    setError("");
    setRetro(null);
    try {
      const r = await fetch("/api/revisar", { method: "POST", body: JSON.stringify({ ejercicioId: ej.id, codigo }) });
      const d = leerResultado(await r.json().catch(() => ({ error: "Respuesta ilegible del servidor." })));
      if (!d.ok) {
        setError(d.error);
        return;
      }
      setRetro(d.retro);
      guardado();
    } catch (e) {
      setError("No se pudo revisar: " + (e as Error).message);
    } finally {
      setCargando(false);
    }
  };

  return (
    <section className="editor">
      <button className="link" onClick={volver}>
        ← Ejercicios
      </button>
      <h2>{ej.titulo}</h2>
      <p>{ej.enunciado}</p>
      <textarea
        value={codigo}
        onChange={(e) => setCodigo(e.target.value)}
        spellCheck={false}
        rows={Math.max(10, codigo.split("\n").length + 2)}
        onKeyDown={(e) => {
          if (e.key === "Tab") {
            e.preventDefault();
            const t = e.currentTarget;
            const i = t.selectionStart;
            setCodigo(codigo.slice(0, i) + "    " + codigo.slice(t.selectionEnd));
            requestAnimationFrame(() => (t.selectionStart = t.selectionEnd = i + 4));
          }
        }}
        aria-label="Tu código en Python"
      />
      <div className="acciones">
        <button className="primario" onClick={revisar} disabled={cargando || !codigo.trim()}>
          {cargando ? "Revisando…" : "Revisar mi código"}
        </button>
        <button className="link" onClick={() => setCodigo(ej.plantilla)} disabled={cargando}>
          Reiniciar
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {retro && <VistaRetro retro={retro} />}
    </section>
  );
}
