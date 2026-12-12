# Tutor de Python

Aplicación web donde estudiantes de primeros semestres practican Python con ejercicios cortos y reciben
retroalimentación inmediata de un tutor con IA: qué está bien, qué línea revisar y una pista, **sin darles la
solución**. Hecha con **AWS Amplify (Gen 2)** y **Amazon Bedrock** (Claude Haiku 4.5).

- Demo: https://main.dwsrpa9d8wnse.amplifyapp.com/ (registro con correo)
- Categoría del concurso: `#social-good` (educación)

![Retroalimentación](docs/capturas/03-retroalimentacion.png)

## El problema

En un curso de introducción a la programación con 30 o 40 estudiantes, cada uno escribe código distinto y el docente
no alcanza a revisarlo todo a tiempo. El estudiante se queda con «no funciona» y sin saber por qué. Este tutor da una
primera revisión al instante, en español, señalando la línea y con una pista que lo obliga a pensar el siguiente paso.

## Arquitectura

```text
Navegador (React + Vite)
   │  Amplify UI Authenticator ─────────────► Amazon Cognito (correo)
   │  generateClient<Schema>() ─────────────► AWS AppSync (GraphQL)
   │                                             ├─ modelo Intento ─► DynamoDB (solo el dueño lo lee)
   │                                             └─ query revisarCodigo ─► Lambda "revisar"
   │                                                                          ├─ DynamoDB UsoDiario (cupo por usuario)
   │                                                                          └─ Bedrock Converse (Claude Haiku 4.5, perfil us.)
Amplify Hosting (CDN) sirve la web
```

Decisiones:

- **Salida estructurada con herramienta forzada** (`toolChoice`) en Converse: el modelo devuelve
  `{correcto, puntaje, resumen, aciertos, problemas[{linea, explicacion}], pista}` y la web la valida
  (`src/retro.ts`) antes de mostrarla o guardarla.
- **El catálogo de ejercicios es código** (`src/ejercicios/catalogo.ts`), compartido por la web y la función. Añadir un
  ejercicio es un PR, sin migraciones. Los `criterios` solo los ve el modelo.
- **Cupo diario por usuario** (30 revisiones, configurable con `LIMITE_DIARIO`) con un contador atómico y TTL en
  DynamoDB: la URL es pública y Bedrock se paga por uso.
- **IAM mínimo:** la función solo puede invocar el perfil `us.` de Claude Haiku 4.5 y sus modelos base.
- **Logs declarados** con 14 días de retención, para que borrar la pila no deje grupos huérfanos.
- **El tutor no ejecuta código.** Razona sobre él (y lo dice). Ejecutar código de terceros exige un sandbox aislado;
  queda como siguiente paso.

## Ejecutar en local

Requisitos: Node 20+, una cuenta de AWS con acceso a Claude Haiku 4.5 en Bedrock (us-east-1) y credenciales en el
entorno.

```bash
npm install
npx ampx sandbox          # crea un backend personal y escribe amplify_outputs.json
npm run dev               # http://localhost:5173
```

## Pruebas

```bash
npm test                  # validador de la respuesta y catálogo
npm run typecheck         # backend y frontend
npm run e2e               # punta a punta contra la URL publicada (crea y borra un usuario temporal)
```

## Desplegar

Hoy el despliegue es manual (la app de Amplify no está conectada al repo):

```bash
npm run deploy:backend    # ampx pipeline-deploy → Cognito, AppSync, DynamoDB, Lambda
npm run deploy:web        # build + subida a Amplify Hosting (scripts/desplegar_web.py)
```

Con el repo conectado en la consola de Amplify, `amplify.yml` hace las dos cosas en cada push a `main`.

## Costos

Ver [docs/COSTOS.md](docs/COSTOS.md). Resumen: la web y el backend caben en la capa gratuita; lo único que se paga es
Bedrock, del orden de 0,2 centavos de dólar por revisión.

## Licencia

MIT
