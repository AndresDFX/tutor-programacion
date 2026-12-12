# CLAUDE.md: Tutor de Python (Amplify + Bedrock)

Proyecto para el concurso **AWS Amplify Your Ideas** (Builder Center), categoría `#social-good`.
Estado y pendientes del concurso: `docs/CONCURSO.md`. **No se entrega al concurso sin el OK de Julián.**

## Mapa

- `amplify/backend.ts`: une auth, data y la función; añade con CDK la tabla `UsoDiario`, el permiso de Bedrock
  acotado y el grupo de logs.
- `amplify/data/resource.ts`: modelo `Intento` (owner) y query `revisarCodigo` → función `revisar`.
- `amplify/functions/revisar/handler.ts`: cupo diario, prompt, Converse con herramienta forzada y logs JSON
  (`evento`, `ms`, tokens).
- `src/ejercicios/catalogo.ts`: ejercicios. Lo comparten la web y la función. Para añadir uno, se agrega aquí y se
  despliegan **backend y web**, porque la función también lo lee.
- `src/retro.ts`: valida la respuesta del modelo. Toda retro pasa por aquí antes de pintarse o guardarse.
- `scripts/desplegar_web.py`: despliegue manual a Amplify Hosting. `scripts/prueba_e2e.py`: prueba real contra la URL.

## Recursos en AWS

- Cuenta **personal**, región **us-east-1**
- App de Amplify `dwsrpa9d8wnse`, rama `main`, URL `https://main.dwsrpa9d8wnse.amplifyapp.com/`.
- Pila `amplify-dwsrpa9d8wnse-main-branch-…`, creada por `ampx pipeline-deploy`.
- Presupuesto `tutor-programacion-5usd`: avisos al 50 % y al 100 % real y al 100 % previsto. Es de **toda la cuenta**,
  no solo del proyecto.

## Reglas

- **La app debe seguir en línea hasta el 22-02-2027.** El requisito de app en línea (ship gate) del concurso no admite
  excepciones. No borrar ni recrear la app de Amplify: la URL cambiaría. No hacer cambios grandes entre el 16-01 y
  el 22-02, salvo en la semana de revisiones de finalistas.
- **Tras cada despliegue, `npm run e2e`** y mirar las capturas de `docs/capturas/`. Un `tsc` en verde no prueba que la
  web funcione.
- Credenciales solo en el entorno. Nunca en el repo, ni en `amplify_outputs.json` (que va en `.gitignore`), ni en
  los logs.
- La retro **no puede dar la solución completa**. Si se cambia el prompt, probar con al menos 3 ejercicios y revisar
  que la pista no resuelva el ejercicio.
- TypeScript: `strict` es obligatorio. Sin él los tipos de Amplify se infieren mal: los campos salen como
  `string[]`. Mantener TypeScript en 5.x, porque `ampx` no soporta la 7.
- `npm install` en `C:`, nunca en Google Drive, donde deja los `package.json` a 0 bytes.
- El artículo y el guion del vídeo del concurso los escribe Julián, no la IA. Claude solo aporta estructura, datos
  medidos y revisión.
