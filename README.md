# Tutor de Python

Aplicación web donde estudiantes de primeros semestres practican Python con ejercicios cortos y reciben
retroalimentación inmediata de un tutor con IA: qué está bien, qué línea revisar y una pista, **sin darles la
solución**. El docente crea grupos, comparte un código y ve en un panel el avance de cada estudiante y los temas que
más cuestan.

- Demo: https://tutor-programacion.amplify.app (registro con correo)

Hecha con **AWS Amplify Gen 3** (Next.js, Postgres gestionado con seguridad por fila, inicio de sesión) y
**Amazon Bedrock** (Claude Haiku 4.5). Categoría del concurso: `#social-good` (educación).

![Panel del docente](docs/capturas/11-panel-docente.png)

## El problema

En un curso de introducción a la programación con 30 o 40 estudiantes, cada uno escribe código distinto y el docente
no alcanza a revisarlo todo a tiempo. El estudiante se queda con «no funciona» y sin saber por qué. El docente, por su
parte, no sabe qué tema reforzar hasta el examen. El tutor da una primera revisión al instante y le muestra al docente
dónde se atasca su grupo.

## Arquitectura

```text
Navegador (Next.js, React)
 ├─ @aws-amplifygen3/backend-client-js ──► Backend Amplify Gen 3 (un solo endpoint)
 │     sign-up / sign-in (correo)            ├─ /auth  sesión en cookie del propio dominio
 │     lecturas con RLS                       └─ /rest  Data API (PostgREST) sobre Postgres gestionado
 └─ fetch /api/revisar, /api/unirse ──► Rutas de Next.js en Amplify (servidor)
                                          ├─ createServerAuth: quién es el usuario (cookie)
                                          ├─ Bedrock Converse (integración `tutor_ia`, Claude Haiku 4.5, perfil us.)
                                          └─ cliente service_role (SigV4): escribe intentos y membresías
```

Tablas (en `migrations/`): `perfiles` (nombre y rol), `grupos` (con código), `membresias` e `intentos`.

| Quién | Ve | Escribe |
|---|---|---|
| Estudiante | su perfil, sus intentos, el nombre de sus grupos | su perfil; se une a grupos **solo por código** (servidor) |
| Docente | sus grupos; perfiles e intentos de **sus** estudiantes | sus grupos |
| Anónimo | nada | nada |
| Servidor (`service_role`) | lo necesario | **intentos** (nadie se pone una nota a mano) y membresías |

Decisiones:

- **Salida estructurada con herramienta forzada** en Converse: el modelo devuelve
  `{correcto, puntaje, resumen, aciertos, problemas[{linea, explicacion}], pista}` y `lib/retro.ts` la valida antes de
  mostrarla o guardarla.
- **Los intentos solo los escribe el servidor.** Las políticas dan a los usuarios solo lectura. Así el puntaje que ve el
  docente es el que dio el tutor.
- **Políticas cruzadas sin recursión:** el docente lee a sus estudiantes mediante funciones `SECURITY DEFINER` en el
  esquema `private`, que el Data API no sirve (patrón de la skill de Amplify).
- **Cupo diario** (`lib/cupo.ts`), contado en intentos guardados desde las 00:00 de Colombia: la URL es pública y
  Bedrock se paga por uso. `LIMITE_DIARIO` (30) por usuario; `LIMITE_DIARIO_DEMO` (50) por usuario para las cuentas
  `@demo.tutor-programacion.example`, que pueden compartir varios evaluadores; y `LIMITE_GLOBAL_DIARIO` (10), el total
  de toda la app en el día: al llegar, nadie gasta Bedrock hasta medianoche. Se cambian como variables de entorno del
  servidor. Ver [docs/COSTOS.md](docs/COSTOS.md).
- **Puntaje calculado en el servidor:** el modelo devuelve si el programa se ejecutaría, un veredicto por criterio y lo
  que saldría en cada caso de prueba del ejercicio (`casos` en `lib/ejercicios.ts`); `correcto` y `puntaje` salen de
  `puntuar()` en `lib/retro.ts`, junto a la rúbrica.
- **Bedrock acotado a un modelo:** la integración se creó con `--arn` del perfil de inferencia, así que el rol de la
  app solo puede invocar ese perfil.
- **El catálogo de ejercicios es código** (`lib/ejercicios.ts`): añadir uno es un PR, sin migraciones. Los
  `criterios` solo los ve el modelo.
- **El tutor no ejecuta código:** razona sobre él y lo dice. Ejecutar código de terceros exige un sandbox aislado;
  queda como siguiente paso.

## Ejecutar en local

Requisitos: Node 22.12+, Docker, AWS CLI v2 reciente (`aws amplifygen3`) y credenciales con acceso a Claude Haiku 4.5
en Bedrock (us-east-1) para la revisión.

```bash
npm install
aws amplifygen3 local run      # Postgres + auth + Data API en Docker, aplica migrations/ y abre Next.js
```

## Pruebas

```bash
npm test                       # validador de la respuesta y catálogo
npm run typecheck
npm run e2e:local              # punta a punta en navegador: docente + estudiante + panel (crea y borra usuarios)
# Políticas RLS con usuarios reales (2 estudiantes y 2 docentes de prueba):
AMPLIFY_BACKEND_URL=http://localhost:3001 AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local \
  CHECK_PASSWORD="$(openssl rand -base64 18)" node scripts/check-rls.mjs
```

## Desplegar

```bash
aws amplifygen3 deploy                 # preview: aplica migrations/ y compila en Amplify
aws amplifygen3 deploy -e production   # producción, después de revisar preview
```

Un cambio de esquema es **un archivo nuevo** en `migrations/` (`aws amplifygen3 local migration create
--description "..."`). Nunca se edita uno aplicado.

## Cuenta de demostración

`scripts/sembrar-demo.mjs` crea una docente con el grupo «Demo · Programación I» y 8 estudiantes **ficticios** con
intentos de muestra (no los generó Bedrock), más un estudiante sin grupo para probar el flujo de unirse. Los correos
son de `demo.tutor-programacion.example`; la contraseña llega por `DEMO_PASSWORD` y no se guarda en el repo.
`--borrar` elimina esos usuarios y, en cascada, todo lo suyo.

**Las pruebas automatizadas nunca usan las cuentas demo.** `prueba_e2e.py`, `check-rls.mjs` y cualquier verificación
en navegador crean sus propios usuarios (`e2e-*@example.com`, `rls-*@example.com`) en local o preview y los borran al
terminar; `probar-pistas.ts` llama a Bedrock directamente y no gasta cupo de nadie. `estudiante@demo…` es la cuenta que
usaría quien evalúe: cada revisión de prueba con ella le quita una de las 50 del día, y todas cuentan para el tope
global. El cupo diario cuenta desde las
00:00 de Colombia (`lib/cupo.ts`).

## Costos

Ver [docs/COSTOS.md](docs/COSTOS.md). En resumen: la app cabe en el plan gratuito (Basic) de Amplify, y lo único que
se paga es Bedrock, del orden de 0,3 centavos de dólar por revisión.

## Licencia

MIT
