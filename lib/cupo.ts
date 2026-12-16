/**
 * Inicio del día del cupo en hora de Colombia (America/Bogota). Antes se contaba desde las 00:00 UTC, que en Colombia
 * son las 19:00: el cupo se renovaba a media tarde. Colombia es UTC-5 todo el año (no tiene horario de verano desde
 * 1993), así que basta con la fecha local que da Intl y el desfase fijo; sin librerías.
 */
export function inicioDiaBogota(ahora: Date = new Date()): Date {
  // en-CA da la fecha como AAAA-MM-DD
  const fecha = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(ahora);
  return new Date(`${fecha}T00:00:00-05:00`);
}

/** Dominio de las cuentas de demostración (scripts/sembrar-demo.mjs), que pueden compartir varios evaluadores. */
export const DOMINIO_DEMO = "demo.tutor-programacion.example";
export const esCuentaDemo = (email: string) => email.trim().toLowerCase().endsWith("@" + DOMINIO_DEMO);

export interface Limites {
  /** Por usuario y día (LIMITE_DIARIO, 30). */
  usuario: number;
  /** Por usuario y día para las cuentas demo (LIMITE_DIARIO_DEMO, 50). */
  demo: number;
  /** Total de la app por día (LIMITE_GLOBAL_DIARIO, 10): el presupuesto es de toda la cuenta de AWS. */
  global: number;
}

const num = (v: string | undefined, d: number) => (v && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);
export const limitesDelEntorno = (env: Record<string, string | undefined> = process.env): Limites => ({
  usuario: num(env.LIMITE_DIARIO, 30),
  demo: num(env.LIMITE_DIARIO_DEMO, 50),
  global: num(env.LIMITE_GLOBAL_DIARIO, 10),
});

/**
 * ¿Puede pedir otra revisión? Primero el tope global (si se llegó, nadie gasta Bedrock), después el del usuario. Los
 * contadores son los intentos guardados hoy (hora de Colombia): un reintento del filtro gasta una llamada más a
 * Bedrock pero cuenta un solo intento.
 */
export function decidirCupo(a: { email: string; usadosUsuario: number; usadosGlobal: number; limites: Limites }):
  { permitido: true } | { permitido: false; mensaje: string } {
  if (a.usadosGlobal >= a.limites.global) {
    return { permitido: false, mensaje: "El tutor llegó hoy a su límite de revisiones para toda la plataforma. Vuelve mañana (el cupo se renueva a medianoche, hora de Colombia)." };
  }
  const tope = esCuentaDemo(a.email) ? a.limites.demo : a.limites.usuario;
  if (a.usadosUsuario >= tope) {
    return { permitido: false, mensaje: `Llegaste al límite de ${tope} revisiones de hoy. Vuelve mañana (el cupo se renueva a medianoche, hora de Colombia).` };
  }
  return { permitido: true };
}
