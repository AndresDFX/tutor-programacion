"use client";
import dynamic from "next/dynamic";
import { python } from "@codemirror/lang-python";
import { oneDark } from "@codemirror/theme-one-dark";
import { indentUnit } from "@codemirror/language";

// CodeMirror solo en el navegador: en el servidor no hay DOM que medir.
const CodeMirror = dynamic(() => import("@uiw/react-codemirror"), {
  ssr: false,
  loading: () => <pre className="codigo">Cargando el editor…</pre>,
});

const EXT = [python(), indentUnit.of("    ")];

export function EditorCodigo({ valor, alCambiar }: { valor: string; alCambiar: (v: string) => void }) {
  return (
    <div className="cm-marco">
      <CodeMirror
        value={valor}
        onChange={alCambiar}
        theme={oneDark}
        extensions={EXT}
        minHeight="220px"
        basicSetup={{ tabSize: 4, foldGutter: false, autocompletion: false }}
        aria-label="Tu código en Python"
      />
    </div>
  );
}
