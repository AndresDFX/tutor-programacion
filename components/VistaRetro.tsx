import type { Retro } from "@/lib/retro";

export function VistaRetro({ retro }: { retro: Retro }) {
  return (
    <section className={"retro " + (retro.correcto ? "bien" : "falta")}>
      <h3>
        {retro.correcto ? "✅ ¡Resuelto!" : "🔧 Casi"} · {retro.puntaje}/100
      </h3>
      <p>{retro.resumen}</p>
      {retro.aciertos.length > 0 && (
        <>
          <h4>Lo que está bien</h4>
          <ul>
            {retro.aciertos.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ul>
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
  );
}
