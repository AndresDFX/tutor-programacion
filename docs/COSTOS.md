# Costos

Estimado el 12-12-2026 en us-east-1, con los precios de la página de Amplify y la tarifa de Claude Haiku 4.5.

| Componente | Uso esperado (concurso) | Costo |
|---|---|---|
| Amplify Gen 3, plan **Basic** | cómputo 5 vCPU-h y 400 GB-h al mes, 100 GB servidos, 100 BCU-h de backend por backend | **0 USD** |
| Backend (Postgres, auth, Data API) | se duerme a los 5 min sin tráfico; despierto, 0,5 BCU como mínimo | dentro del plan Basic |
| **Bedrock: Claude Haiku 4.5** | ~1.000 tokens de entrada y ~400 de salida por revisión | **≈ 0,003 USD por revisión** |

- 1.000 revisiones ≈ **3 USD** con el prompt del 12-12. Desde el 17-12 (veredicto por criterio, casos de prueba con
  su traza) una llamada mide ~4.180 tokens de entrada y ~910 de salida (máx. medido 4.261 / 1.228; tope `maxTokens`
  1.500): ≈ 0,0087 USD de media y como mucho ≈ 0,0118 USD por llamada (1 USD/M de entrada y 5 USD/M de salida).
  En la regresión del 17-12, 21 de 30 revisiones de código con error necesitaron el reintento del filtro (2 llamadas).
- **Topes (`lib/cupo.ts`, variables de entorno del servidor):** `LIMITE_DIARIO` = 30 revisiones por usuario y día;
  `LIMITE_DIARIO_DEMO` = 50 para las cuentas `@demo.tutor-programacion.example`; `LIMITE_GLOBAL_DIARIO` = 10 para toda
  la app (decisión del 17-12: ~5 USD en todo el juzgamiento). Como el global es menor, en la práctica manda él
  también sobre las cuentas demo. El día empieza a las 00:00 de Colombia. Cuentan los intentos guardados: un reintento del filtro gasta una
  llamada más a Bedrock pero cuenta un solo intento.
- **Peor caso con el tope global:** 50 intentos al día, todos con reintento (100 llamadas) y al tope de salida:
  100 × 0,0118 ≈ **1,18 USD/día**. Con el consumo medido y todos con reintento: ≈ 0,87 USD/día; sin reintentos:
  ≈ 0,44 USD/día. Del 16-01 al 12-02 (28 días) con el tope lleno TODOS los días: ≈ 12-33 USD, **por encima del
  presupuesto de 5 USD**. Para quedar en ~5 USD con el tope lleno a diario, `LIMITE_GLOBAL_DIARIO` tendría que ser
  ≈ 10-15. **Con 10** (20 llamadas/día en el peor caso): ≈ 0,24 USD/día al tope de salida y ≈ 0,17 con el consumo medido;
  28 días con el tope lleno a diario: ≈ 4,9-6,6 USD.
- **Riesgo del plan Basic:** si se agota un cupo, el recurso **se pausa hasta el mes siguiente**, porque los excedentes
  vienen desactivados. Durante el juzgamiento eso tumbaría la app. Revisar el consumo cada semana en enero y febrero y,
  si se acerca al límite, pasar ese mes al plan Pro (20 USD).
- Cada revisión registra `tokensEntrada`, `tokensSalida` y `ms` en los logs del servidor (`evento: "revision"`). El
  costo real se calcula sumando esos tokens.
- Presupuesto de la cuenta: `tutor-programacion-5usd`, con avisos por correo al 50 % y al 100 %.
