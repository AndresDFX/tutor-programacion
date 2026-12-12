# Costos

Medido y estimado el 12-12-2026, en us-east-1.

| Servicio | Uso esperado (concurso) | Costo |
|---|---|---|
| Amplify Hosting | web estática, <1 GB/mes servido | capa gratuita |
| Cognito | <100 usuarios activos/mes | capa gratuita (10.000 MAU en el plan Lite) |
| AppSync + DynamoDB | miles de operaciones/mes, MB de datos | capa gratuita |
| Lambda `revisar` | cientos de invocaciones, ~3 s, 512 MB | capa gratuita |
| CloudWatch Logs | MB/mes, 14 días de retención | capa gratuita |
| **Bedrock: Claude Haiku 4.5** | ~1.000 tokens de entrada y ~400 de salida por revisión | **≈ 0,003 USD por revisión** |

- 1.000 revisiones salen a unos **3 USD**. El tope de 30 revisiones por usuario y día limita el abuso.
- Cada revisión registra `tokensEntrada`, `tokensSalida` y `ms` en los logs de la función, así que el costo real se
  calcula con CloudWatch Logs Insights:

```text
fields tokensEntrada, tokensSalida, ms
| filter evento = "revision"
| stats count() as revisiones, sum(tokensEntrada) as entrada, sum(tokensSalida) as salida, avg(ms) as ms_promedio
```

- Presupuesto de la cuenta: `tutor-programacion-5usd`, con avisos por correo.
- **Encendida y sin uso cuesta prácticamente 0**, así que no conviene apagarla y redesplegarla: la URL debe seguir
  siendo la misma durante el juzgamiento.
