import { useEffect, useMemo, useState } from "react";
import { Authenticator } from "@aws-amplify/ui-react";
import { generateClient } from "aws-amplify/data";
import type { Schema } from "../amplify/data/resource";
import { EJERCICIOS, TEMAS, type Ejercicio } from "./ejercicios/catalogo";
import { leerResultado, type Retro } from "./retro";

const client = generateClient<Schema>();
type Intento = Schema["Intento"]["type"];

export default function App() {
  return (
    <Authenticator signUpAttributes={["email"]}>
      {({ signOut, user }) => <Tutor correo={user?.signInDetails?.loginId ?? ""} salir={signOut} />}
    </Authenticator>
  );
}

function Tutor({ correo, salir }: { correo: string; salir?: () => void }) {
  const [actual, setActual] = useState<Ejercicio | null>(null);
  const [intentos, setIntentos] = useState<Intento[]>([]);

  const cargar = async () => {
    const { data } = await client.models.Intento.list({ limit: 500 });
    setIntentos(data);
  };
  useEffect(() => {
    void cargar();
  }, []);

  const mejor = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of intentos) m.set(i.ejercicioId, Math.max(m.get(i.ejercicioId) ?? 0, i.puntaje));
    return m;
  }, [intentos]);
  const resueltos = intentos.filter((i) => i.correcto).map((i) => i.ejercicioId);
  const nResueltos = new Set(resueltos).size;

  return (
    <div className="app">
      <header>
        <h1 onClick={() => setActual(null)}>🐍 Tutor de Python</h1>
        <span className="usuario">
          {correo} · <button className="link" onClick={salir}>Salir</button>
        </span>
      </header>
      {actual ? (
        <Editor ej={actual} volver={() => setActual(null)} guardado={cargar} />
      ) : (
        <main>
          <p className="progreso">
            Resueltos: <b>{nResueltos}</b> de {EJERCICIOS.length}
            <progress value={nResueltos} max={EJERCICIOS.length} />
          </p>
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
                      {resueltos.includes(e.id) ? " ✅" : ""}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </main>
      )}
      <footer>
        Hecho con AWS Amplify y Amazon Bedrock · el tutor no ejecuta tu código: lo lee y razona sobre él.
      </footer>
    </div>
  );
}

function Editor({ ej, volver, guardado }: { ej: Ejercicio; volver: () => void; guardado: () => void }) {
  const clave = `borrador:${ej.id}`;
  const [codigo, setCodigo] = useState(() => localStorage.getItem(clave) ?? ej.plantilla);
  const [cargando, setCargando] = useState(false);
  const [retro, setRetro] = useState<Retro | null>(null);
  const [error, setError] = useState("");

  useEffect(() => localStorage.setItem(clave, codigo), [clave, codigo]);

  const revisar = async () => {
    setCargando(true);
    setError("");
    setRetro(null);
    try {
      const { data, errors } = await client.queries.revisarCodigo({ ejercicioId: ej.id, codigo });
      if (errors?.length) throw new Error(errors[0].message);
      const r = leerResultado(data);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setRetro(r.retro);
      await client.models.Intento.create({
        ejercicioId: ej.id,
        tema: ej.tema,
        codigo,
        correcto: r.retro.correcto,
        puntaje: r.retro.puntaje,
        retro: JSON.stringify(r.retro),
      });
      guardado();
    } catch (e) {
      setError("No se pudo revisar: " + (e as Error).message);
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="editor">
      <button className="link" onClick={volver}>← Ejercicios</button>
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
      {error && <p className="error" role="alert">{error}</p>}
      {retro && (
        <section className={"retro " + (retro.correcto ? "bien" : "falta")}>
          <h3>
            {retro.correcto ? "✅ ¡Resuelto!" : "🔧 Casi"} · {retro.puntaje}/100
          </h3>
          <p>{retro.resumen}</p>
          {retro.aciertos.length > 0 && (
            <>
              <h4>Lo que está bien</h4>
              <ul>{retro.aciertos.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </>
          )}
          {retro.problemas.length > 0 && (
            <>
              <h4>Para revisar</h4>
              <ul>
                {retro.problemas.map((p, i) => (
                  <li key={i}>
                    {p.linea > 0 && <code>línea {p.linea}</code>} {p.explicacion}
                  </li>
                ))}
              </ul>
            </>
          )}
          {retro.pista && (
            <p className="pista">
              💡 <b>Pista:</b> {retro.pista}
            </p>
          )}
        </section>
      )}
    </main>
  );
}
