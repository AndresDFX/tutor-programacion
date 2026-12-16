"use client";
import { useCallback, useEffect, useState } from "react";
import { backend } from "@/lib/backend";
import { Portada } from "./Portada";
import { Bienvenida } from "./Bienvenida";
import { Estudiante } from "./Estudiante";
import { PanelDocente } from "./PanelDocente";
import { SelectorTema } from "./SelectorTema";

export type Perfil = { id: string; nombre: string; rol: "estudiante" | "docente" };

export default function App() {
  const [estado, setEstado] = useState<"cargando" | "fuera" | "dentro">("cargando");
  const [perfil, setPerfil] = useState<Perfil | null>(null);
  const [vista, setVista] = useState<"panel" | "practicar">("panel");

  const cargar = useCallback(async () => {
    const { data } = await backend().auth.getSession();
    const user = data?.session?.user;
    if (!user) {
      setEstado("fuera");
      return;
    }
    const { data: p } = await backend().from("perfiles").select("id, nombre, rol").eq("id", user.id).maybeSingle();
    setPerfil((p as Perfil) ?? null);
    setEstado("dentro");
  }, []);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  const salir = async () => {
    await backend().auth.signOut();
    setPerfil(null);
    setEstado("fuera");
  };

  return (
    <div className="app">
      <header>
        <h1>🐍 Tutor de Python</h1>
        <div className="cabecera-der">
          {estado === "dentro" && perfil && (
            <nav className="usuario">
              {perfil.rol === "docente" && (
                <>
                  <button className={"pestana" + (vista === "panel" ? " activa" : "")} onClick={() => setVista("panel")}>
                    Panel docente
                  </button>
                  <button
                    className={"pestana" + (vista === "practicar" ? " activa" : "")}
                    onClick={() => setVista("practicar")}
                  >
                    Practicar
                  </button>
                </>
              )}
              <span>{perfil.nombre}</span>
              <button className="link" onClick={salir}>
                Salir
              </button>
            </nav>
          )}
          <SelectorTema />
        </div>
      </header>
      <main>
        {estado === "cargando" && <p className="suave">Comprobando la sesión…</p>}
        {estado === "fuera" && <Portada alEntrar={cargar} />}
        {estado === "dentro" && !perfil && <Bienvenida alGuardar={cargar} />}
        {estado === "dentro" && perfil?.rol === "docente" && vista === "panel" && <PanelDocente />}
        {estado === "dentro" && perfil && (perfil.rol === "estudiante" || vista === "practicar") && (
          <Estudiante perfil={perfil} />
        )}
      </main>
      <footer>
        Hecho con AWS Amplify y Amazon Bedrock · el tutor no ejecuta tu código: lo lee y razona sobre él.
      </footer>
    </div>
  );
}
