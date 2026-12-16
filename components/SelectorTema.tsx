"use client";
import { useEffect, useState } from "react";
import { CLAVE_TEMA as CLAVE, type Tema } from "@/lib/tema";


/** Lo mismo que hace el script del <head>, para aplicar el cambio sin recargar. */
function aplicar(t: Tema) {
  const raiz = document.documentElement;
  if (t === "sistema") delete raiz.dataset.tema;
  else raiz.dataset.tema = t;
}

export function SelectorTema() {
  // Arranca en «sistema» para que el HTML del servidor y el primer render coincidan; luego lee la elección.
  const [tema, setTema] = useState<Tema>("sistema");
  useEffect(() => {
    try {
      const t = localStorage.getItem(CLAVE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con localStorage tras hidratar
      if (t === "claro" || t === "oscuro") setTema(t);
    } catch {
      /* sin localStorage (modo privado, bloqueado): se queda en «sistema» */
    }
  }, []);

  const cambiar = (t: Tema) => {
    setTema(t);
    aplicar(t);
    try {
      if (t === "sistema") localStorage.removeItem(CLAVE);
      else localStorage.setItem(CLAVE, t);
    } catch {
      /* no se recordará, pero el cambio ya se aplicó */
    }
  };

  return (
    <label className="tema">
      Tema
      <select value={tema} onChange={(e) => cambiar(e.target.value as Tema)}>
        <option value="sistema">Sistema</option>
        <option value="claro">Claro</option>
        <option value="oscuro">Oscuro</option>
      </select>
    </label>
  );
}
