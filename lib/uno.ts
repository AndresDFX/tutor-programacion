/** Una relación embebida de PostgREST llega como objeto (muchos-a-uno) o, según el tipado, como lista: tomar una. */
export function uno<T>(x: unknown): T | null {
  if (Array.isArray(x)) return (x[0] as T) ?? null;
  return (x as T) ?? null;
}
