"use client";
import { useState } from "react";
import { backend } from "@/lib/backend";

const MENSAJES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Correo o contraseña incorrectos.",
  USER_ALREADY_EXISTS: "Ya hay una cuenta con ese correo. Inicia sesión.",
  PASSWORD_TOO_SHORT: "La contraseña debe tener al menos 8 caracteres.",
  INVALID_EMAIL: "Ese correo no es válido.",
};

export function Acceso({ alEntrar }: { alEntrar: () => void }) {
  const [modo, setModo] = useState<"entrar" | "registro">("entrar");
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [nombre, setNombre] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setEnviando(true);
    const b = backend();
    const r =
      modo === "registro"
        ? await b.auth.signUp.email({ email, password: clave, name: nombre || email.split("@")[0] })
        : await b.auth.signIn.email({ email, password: clave });
    setEnviando(false);
    if (r.error) {
      const code = (r.error as { code?: string }).code ?? "";
      setError(MENSAJES[code] ?? "No se pudo completar. Revisa los datos e intenta de nuevo.");
      console.warn("auth", code, r.error.message);
      return;
    }
    alEntrar();
  };

  return (
    <section className="acceso">
      <h2>{modo === "entrar" ? "Inicia sesión" : "Crea tu cuenta"}</h2>
      <p className="suave">
        Practica Python con ejercicios cortos y recibe una revisión al instante: qué está bien, qué línea revisar y una
        pista, sin que te den la solución.
      </p>
      <form onSubmit={enviar}>
        {modo === "registro" && (
          <label>
            Nombre
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" required maxLength={80} />
          </label>
        )}
        <label>
          Correo
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            value={clave}
            onChange={(e) => setClave(e.target.value)}
            autoComplete={modo === "entrar" ? "current-password" : "new-password"}
            minLength={8}
            required
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primario" disabled={enviando}>
          {enviando ? "Un momento…" : modo === "entrar" ? "Entrar" : "Crear cuenta"}
        </button>
      </form>
      <button className="link" onClick={() => setModo(modo === "entrar" ? "registro" : "entrar")}>
        {modo === "entrar" ? "¿No tienes cuenta? Regístrate" : "¿Ya tienes cuenta? Inicia sesión"}
      </button>
    </section>
  );
}
