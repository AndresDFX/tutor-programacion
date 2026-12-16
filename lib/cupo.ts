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
