"use client";
import { useState } from "react";
import { backend } from "@/lib/backend";

/** Primera vez: nombre y rol. Se escribe una sola vez (perfil_insert exige id = auth.uid()). */
export function Bienvenida({ alGuardar }: { alGuardar: () => void }) {
  const [nombre, setNombre] = useState("");
  const [rol, setRol] = useState<"estudiante" | "docente">("estudiante");
  const [error, setError] = useState("");

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await backend().from("perfiles").insert({ nombre: nombre.trim(), rol });
    if (error) {
      setError("No pude guardar tu perfil. Intenta de nuevo.");
      console.warn("perfil", error.code, error.message);
      return;
    }
    alGuardar();
  };

  return (
    <section className="acceso">
      <h2>¡Bienvenido!</h2>
      <form onSubmit={guardar}>
        <label>
          ¿Cómo te llamas?
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={80} />
        </label>
        <fieldset>
          <legend>Voy a usar el tutor como…</legend>
          <label className="opcion">
            <input type="radio" checked={rol === "estudiante"} onChange={() => setRol("estudiante")} /> Estudiante:
            quiero practicar
          </label>
          <label className="opcion">
            <input type="radio" checked={rol === "docente"} onChange={() => setRol("docente")} /> Docente: quiero crear
            grupos y ver el avance de mis estudiantes
          </label>
        </fieldset>
        {error && <p className="error">{error}</p>}
        <button className="primario">Empezar</button>
      </form>
    </section>
  );
}
