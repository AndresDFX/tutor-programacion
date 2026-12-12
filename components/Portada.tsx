import { Acceso } from "./Acceso";

/** Lo que ve quien llega sin sesión: qué es, para quién, y el acceso al lado. */
export function Portada({ alEntrar }: { alEntrar: () => void }) {
  return (
    <div className="portada">
      <section className="hero">
        <p className="etiqueta">Para cursos de introducción a la programación</p>
        <h2>Escribe tu código. Recibe una revisión en segundos. Encuentra tú la solución.</h2>
        <p>
          El tutor lee tu código en Python, te dice qué está bien, qué línea revisar y te da una pista.
          <b> Nunca te da la respuesta.</b>
        </p>
        <div className="ejemplo" aria-label="Ejemplo de revisión">
          <pre className="codigo">{"n = int(input())\nsuma = 0\nfor i in range(n):\n    suma += i\nprint(suma)"}</pre>
          <div className="retro">
            <b>60/100 · Casi</b>
            <p>✔ Inicializas el acumulador en 0 y usas un bucle for.</p>
            <p>
              Línea 3: <code>range(n)</code> se detiene antes de <code>n</code>.
            </p>
            <p className="pista">💡 ¿Qué números recorre realmente tu bucle si n = 3?</p>
          </div>
        </div>
        <ul className="ventajas">
          <li>
            <b>Estudiantes</b>
            <span>10 ejercicios en 5 temas, intentos ilimitados y tu progreso guardado.</span>
          </li>
          <li>
            <b>Docentes</b>
            <span>Crean un grupo, comparten un código y ven en un panel qué tema le cuesta más al grupo.</span>
          </li>
          <li>
            <b>Privado</b>
            <span>Cada estudiante ve solo lo suyo; la nota la pone el servidor, no el navegador.</span>
          </li>
        </ul>
      </section>
      <Acceso alEntrar={alEntrar} />
    </div>
  );
}
