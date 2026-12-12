# Costos

Estimado el 12-12-2026 en us-east-1, con los precios de la página de Amplify y la tarifa de Claude Haiku 4.5.

| Componente | Uso esperado (concurso) | Costo |
|---|---|---|
| Amplify Gen 3, plan **Basic** | cómputo 5 vCPU-h y 400 GB-h al mes, 100 GB servidos, 100 BCU-h de backend por backend | **0 USD** |
| Backend (Postgres, auth, Data API) | se duerme a los 5 min sin tráfico; despierto, 0,5 BCU como mínimo | dentro del plan Basic |
| **Bedrock: Claude Haiku 4.5** | ~1.000 tokens de entrada y ~400 de salida por revisión | **≈ 0,003 USD por revisión** |

- 1.000 revisiones ≈ **3 USD**. El tope es de 30 revisiones por usuario y día.
- **Riesgo del plan Basic:** si se agota un cupo, el recurso **se pausa hasta el mes siguiente**, porque los excedentes
  vienen desactivados. Durante el juzgamiento eso tumbaría la app. Revisar el consumo cada semana en enero y febrero y,
  si se acerca al límite, pasar ese mes al plan Pro (20 USD).
- Cada revisión registra `tokensEntrada`, `tokensSalida` y `ms` en los logs del servidor (`evento: "revision"`). El
  costo real se calcula sumando esos tokens.
- Presupuesto de la cuenta: `tutor-programacion-5usd`, con avisos por correo al 50 % y al 100 %.
