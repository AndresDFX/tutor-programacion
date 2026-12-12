# CLAUDE.md: Tutor de Python (Amplify Gen 3 + Bedrock)

Proyecto para el concurso **AWS Amplify Your Ideas** (Builder Center), categoría `#social-good`. Estado y pendientes:
`docs/CONCURSO.md`. **No se entrega al concurso sin el OK de Julián.**

**Usa la skill `aws-amplify`** (`.claude/skills/aws-amplify/`, del AWS Agent Toolkit) para todo lo de Amplify. El
concurso exige construir con ella, y es un proyecto **Gen 3**: hay `amplify.jsonc`. No mezclar con comandos de Gen 2
(`ampx`, `aws amplify`).

## Mapa

- `migrations/*.sql`: el esquema. Cada cambio va en un archivo nuevo (`aws amplifygen3 local migration create`).
  **Nunca se edita uno aplicado** (`checksum_mismatch`), y `deploy` aplica sin preguntar un `drop`.
- `app/api/revisar/route.ts`: cupo diario → Bedrock → guarda el intento con `service_role`.
  `app/api/unirse/route.ts`: unirse a un grupo por código.
- `lib/tutor.ts`: prompt y llamada Converse con herramienta forzada. `lib/retro.ts`: valida la respuesta; toda retro
  pasa por aquí. `lib/servidor.ts`: usuario de la petición y cliente `service_role` (solo en el servidor).
  `lib/backend.ts`: cliente del navegador, con `sessionStore: 'cookie'` para que el servidor vea la sesión.
- `lib/ejercicios.ts`: catálogo. Al añadir un ejercicio basta con desplegar; no hay migración.
- `components/`: `App` (sesión y rol), `Acceso`, `Bienvenida`, `Estudiante`, `PanelDocente` y `VistaRetro`.
- `scripts/prueba_e2e.py`: navegador docente y estudiante. `scripts/check-rls.mjs`: políticas con usuarios reales.

## Recursos en AWS

- Cuenta **personal**, región **us-east-1**
- App de Amplify Gen 3 `tutor-programacion` con los entornos `preview` y `production`, e integración Bedrock
  `tutor_ia` limitada a `us.anthropic.claude-haiku-4-5-20251001-v1:0`.
- La CLI v2 está en `%LOCALAPPDATA%\awscliv2\Amazon\AWSCLIV2\aws.exe`, extraída sin instalador porque el MSI pide
  administrador. La CLI del PATH es la v1 y no tiene `amplifygen3`.
- Presupuesto `tutor-programacion-5usd`, de **toda la cuenta**.
- La versión anterior en **Gen 2** (app `dwsrpa9d8wnse`, en la rama `main` del repo hasta fusionar `gen3`) sigue
  desplegada. Borrarla requiere el OK de Julián.

## Reglas

- Datos de demostración: solo con `scripts/sembrar-demo.mjs` (usuarios de `demo.tutor-programacion.example`); nunca mezclarlos con datos reales de estudiantes ni presentarlos como un piloto.

- **Producción en línea hasta el 22-02-2027.** El requisito de app en línea del concurso no tiene excepciones. No borrar
  ni recrear la app, porque la URL cambiaría. No hacer cambios grandes entre el 16-01 y el 22-02, salvo en la semana de
  revisiones de finalistas.
- **Antes de pasar a producción, se despliega y se prueba en `preview`**: `prueba_e2e.py --env preview` y
  `check-rls.mjs`. Las dos pruebas crean usuarios: nunca se corren contra producción.
- Credenciales solo en el entorno. `.secrets/` y `amplify.local.json` nunca van al repo.
- **La retroalimentación no puede dar la solución.** Si cambias el prompt, prueba al menos 3 ejercicios y lee las pistas.
- Las políticas nunca se arreglan quitando RLS ni con `USING (true)`.
- `npm install` en `C:`, nunca en Google Drive.
- El artículo y el guion del vídeo del concurso los escribe Julián, no la IA. Claude solo aporta estructura, datos
  medidos y revisión.
