# Costos

Estimado el 12-12-2026 en us-east-1, con los precios de la página de Amplify y la tarifa de Claude Haiku 4.5.

| Componente | Uso esperado (concurso) | Costo |
|---|---|---|
| Amplify Gen 3, plan **Basic** | cómputo 5 vCPU-h y 400 GB-h al mes, 100 GB servidos, 100 BCU-h de backend por backend | **0 USD** |
| Backend (Postgres, auth, Data API) | se duerme a los 5 min sin tráfico; despierto, 0,5 BCU como mínimo | dentro del plan Basic |
| **Bedrock: Claude Haiku 4.5** | ~1.000 tokens de entrada y ~400 de salida por revisión | **≈ 0,003 USD por revisión** |

- 1.000 revisiones ≈ **3 USD** con el prompt del 12-12. Desde el 17-12 (veredicto por criterio y casos de prueba) una
  llamada mide ~3.900 tokens de entrada y ~680 de salida (máx. medido 3.988 / 888, tope `maxTokens` 1.500):
  ≈ 0,0073 USD de media y como mucho 0,0115 USD por llamada (1 USD/M de entrada y 5 USD/M de salida).
- **Topes (`lib/cupo.ts`, variables de entorno del servidor):** `LIMITE_DIARIO` = 30 revisiones por usuario y día;
  `LIMITE_DIARIO_DEMO` = 50 para las cuentas `@demo.tutor-programacion.example`; `LIMITE_GLOBAL_DIARIO` = 50 para toda
  la app. El día empieza a las 00:00 de Colombia.
- **Peor caso con el tope global:** 50 intentos al día, cada uno con un reintento del filtro (2 llamadas) y las dos
  al tope de 1.500 tokens de salida: 100 × 0,0115 ≈ **1,15 USD/día**. Con el consumo medido (≈ 0,0073 por llamada) y
  todos con reintento: ≈ 0,73 USD/día; sin reintentos: ≈ 0,37 USD/día. Del 16-01 al 12-02 (28 días) el peor caso
  teórico son ≈ 32 USD y el realista con el tope lleno todos los días, ≈ 10-20 USD: **más que el presupuesto de 5 USD**.
  El tope global no basta por sí solo; ver el informe del 17-12.
- **Riesgo del plan Basic:** si se agota un cupo, el recurso **se pausa hasta el mes siguiente**, porque los excedentes
  vienen desactivados. Durante el juzgamiento eso tumbaría la app. Revisar el consumo cada semana en enero y febrero y,
  si se acerca al límite, pasar ese mes al plan Pro (20 USD).
- Cada revisión registra `tokensEntrada`, `tokensSalida` y `ms` en los logs del servidor (`evento: "revision"`). El
  costo real se calcula sumando esos tokens.
- Presupuesto de la cuenta: `tutor-programacion-5usd`, con avisos por correo al 50 % y al 100 %.
