# AWS Amplify Your Ideas: estado de la entrega

Reglas: https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas?tab=rules
Entrega hasta el **15-01-2027 a las 23:59 PT** (16-01, 02:59 en Colombia). Evaluación del 16-01 al 12-02. Ganadores
la semana del 22-02. Colombia es elegible (verificado el 12-12-2026).

**NO ENTREGADO.** Julián lo valida antes.

| Requisito | Estado |
|---|---|
| App web en el **nuevo Amplify (Gen 3)**, en línea y con URL pública (ship gate) | ✅ https://tutor-programacion.amplify.app (production, 12-12) |
| Construida en el plan gratuito de Amplify (Basic) | ✅ |
| **Usar la skill de Amplify del AWS Agent Toolkit, con prueba** | ✅ Instalada el 12-12 en `.claude/skills/aws-amplify` (commit propio en el repo). Con ella se migró a Gen 3 y se construyó el panel docente: `local init`, migraciones con RLS, integración Bedrock, `deploy`. Evidencia en el historial de git y en `docs/evidencia-skill.md` |
| Repo público con código y README | ✅ Público desde el 13-12-2026: github.com/AndresDFX/tutor-programacion |
| Vídeo de menos de 3 min, con mención hablada del concurso y `#AWSAmplifyCompetition` al principio de la descripción (YouTube o Vimeo) | ❌ Lo graba Julián |
| Artículo de 500 palabras o más en Builder Center: problema, momento «ajá», consejo, aprendizajes, costo, categoría y enlaces a la app, el repo y el vídeo | ❌ Lo escribe Julián. Hay datos en `docs/COSTOS.md` y capturas en `docs/capturas/` |
| Etiqueta de categoría `#social-good` | pendiente, va en el artículo |
| Aplicación original, no publicada antes | ✅ creada desde cero el 12-12-2026 |

## Material para el artículo (datos reales, no texto final)

- Primera versión en Amplify **Gen 2** (Cognito, AppSync y DynamoDB). Al instalar la skill vi que el concurso pide
  **Gen 3** y la rehíce el mismo día, reutilizando el prompt, la validación y los ejercicios.
- Momento «ajá» posible: las políticas cruzadas docente-estudiante daban recursión (grupos → membresías → grupos). Se
  resolvió con funciones `SECURITY DEFINER` en un esquema privado.
- Decisión: los intentos solo los escribe el servidor, para que nadie se ponga una nota a mano. La prueba
  `check-rls.mjs` lo verifica.
- Ajuste del prompt: la primera versión daba en la pista la corrección exacta («termine en n+1»). Ahora prohíbe
  incluso una línea con la corrección.

## Ideas para mejorar la nota (criterios al 25 % cada uno)

1. **Utilidad:** ejercicios propios por grupo y exportar el avance a CSV.
2. **Innovación:** ejecutar las pruebas en un sandbox (Lambda aislada sin red) y darle al modelo la salida real.
3. **Ejecución:** un editor con resaltado (CodeMirror) y accesibilidad revisada.
4. **Narrativa:** el caso real del aula: cuántos estudiantes, qué errores repiten, qué cambió.
