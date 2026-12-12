# Evidencia: uso de la skill de Amplify del AWS Agent Toolkit

- **Skill:** `aws-amplify` (core skill) del repositorio oficial
  [aws/agent-toolkit-for-aws](https://github.com/aws/agent-toolkit-for-aws), commit `430c98f` (12-12-2026).
- **Instalación:** `.claude/skills/aws-amplify/`, la ruta de proyecto que el README del toolkit indica para Claude
  Code. El origen está anotado en `ORIGEN.txt`.
- **Agente:** Claude Code.

## Qué decidió o indicó la skill en este proyecto

1. **Gen 3 o Gen 2: decidir primero.** El proyecto tenía `amplify/backend.ts`, que es Gen 2. La skill recomienda Gen 3
   para toda app web nueva, y el concurso pide «el nuevo Amplify», así que se migró.
2. **Dónde empezar:** stack local (`aws amplifygen3 local init --type fullstack`, `local run`), migración con grant,
   RLS y políticas, y después `deploy` a `preview`, antes que `production`.
3. **Políticas:** patrón de miembros con funciones `SECURITY DEFINER` en un esquema `private` para evitar la recursión
   `42P17`. Nunca `USING (true)` ni quitar RLS.
4. **Next.js:** pasar `AMPLIFY_BACKEND_URL` y `AMPLIFY_BACKEND_PUBLISHABLE_KEY` por `next.config.ts`, crear el cliente
   solo en el navegador y usar `sessionStore: 'cookie'` para que `createServerAuth` vea la sesión en las rutas.
5. **Bedrock:** `integration connect bedrock --arn <perfil us.>` para limitar el acceso a un solo modelo, y leer
   `BEDROCK_REGION`/`BEDROCK_MODEL_ID` en código de servidor.
6. **Comprobar con usuarios reales por el Data API** (`check-rls.mjs`) y en un navegador (`prueba_e2e.py`); borrar los
   usuarios de prueba.

## Comandos ejecutados (12-12-2026)

```text
aws amplifygen3 local init --type fullstack --app tutor-programacion
aws amplifygen3 local migration create --description "esquema tutor y panel docente"
aws amplifygen3 local run
aws amplifygen3 create --yes
aws amplifygen3 integration connect bedrock --name tutor_ia --arn arn:aws:bedrock:us-east-1:<cuenta>:inference-profile/us.anthropic.claude-haiku-4-5-20251001-v1:0 --env preview --env production
aws amplifygen3 deploy
aws amplifygen3 deploy -e production
```

Las capturas de la consola y de la sesión las agrega Julián si el formulario del concurso pide algo más que esto.
