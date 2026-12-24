/**
 * Caché stale-while-revalidate para las lecturas de la API.
 *
 * El dashboard habla con una API remota, así que lo que se percibe como
 * "lentitud al navegar" es casi siempre la espera de red: cada vista volvía a
 * pedir todo desde cero en cada `onMounted`. Con esta caché una vista ya
 * visitada se pinta al instante con lo último que se sabe y la petición de
 * revalidación ocurre en segundo plano.
 *
 * Reglas:
 * - Sin entrada en caché -> se espera a la red (igual que antes).
 * - Entrada fresca (edad < ttl) -> se devuelve sin tocar la red.
 * - Entrada vencida -> se devuelve igual y se revalida en segundo plano;
 *   cuando llegan los datos nuevos se avisa por `onUpdate`.
 * - Peticiones simultáneas con la misma clave comparten la misma promesa.
 */

interface CacheEntry<T = unknown> {
  data: T
  /** `performance.now()` del momento en que se guardó. */
  at: number
}

const entries = new Map<string, CacheEntry>()
const inflight = new Map<string, Promise<unknown>>()

/** Vida por defecto de una entrada antes de considerarse vencida. */
export const TTL_CORTO = 30_000
/** Para listados que cambian poco durante una sesión. */
export const TTL_MEDIO = 2 * 60_000
/** Para catálogos (áreas, cargos, regímenes, tipos de documento...). */
export const TTL_LARGO = 15 * 60_000

const ahora = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

export interface SwrOptions<T> {
  /** Milisegundos que una entrada se considera fresca. Por defecto `TTL_CORTO`. */
  ttl?: number
  /**
   * Se llama cuando una revalidación en segundo plano trae datos nuevos.
   * Permite que la vista se repinte sin haber mostrado ningún spinner.
   */
  onUpdate?: (data: T) => void
  /** Ignora la entrada guardada y fuerza la ida a la red (botones "Actualizar"). */
  force?: boolean
}

/**
 * Devuelve el valor cacheado si existe (revalidando por detrás cuando toca) o
 * espera a la red la primera vez.
 */
export async function swr<T>(
  key: string,
  fetcher: () => Promise<T>,
  options: SwrOptions<T> = {},
): Promise<T> {
  const { ttl = TTL_CORTO, onUpdate, force = false } = options
  const entry = entries.get(key) as CacheEntry<T> | undefined

  if (!force && entry) {
    const vencida = ahora() - entry.at > ttl
    if (vencida) {
      // Revalidación en segundo plano: el usuario ya tiene algo en pantalla.
      void revalidar(key, fetcher)
        .then((fresca) => onUpdate?.(fresca))
        .catch(() => {
          // Un fallo de revalidación no debe romper la vista: se queda lo cacheado.
        })
    }
    return entry.data
  }

  return revalidar(key, fetcher)
}

/** Lanza (o reutiliza) la petición de red y guarda el resultado. */
function revalidar<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const enCurso = inflight.get(key) as Promise<T> | undefined
  if (enCurso) return enCurso

  const promesa = fetcher()
    .then((data) => {
      entries.set(key, { data, at: ahora() })
      return data
    })
    .finally(() => {
      inflight.delete(key)
    })

  inflight.set(key, promesa)
  return promesa
}

/** Lectura síncrona de lo que haya en caché, sin tocar la red. */
export function peek<T>(key: string): T | undefined {
  return (entries.get(key) as CacheEntry<T> | undefined)?.data
}

/** Mete un valor en la caché (por ejemplo tras un POST que ya devolvió el dato). */
export function prime<T>(key: string, data: T): void {
  entries.set(key, { data, at: ahora() })
}

/**
 * Invalida una clave exacta o todas las que empiecen por `prefijo:`.
 * Sin argumentos vacía la caché entera.
 */
export function invalidar(claveOPrefijo?: string): void {
  if (!claveOPrefijo) {
    entries.clear()
    return
  }
  if (entries.has(claveOPrefijo)) entries.delete(claveOPrefijo)
  for (const key of entries.keys()) {
    if (key.startsWith(`${claveOPrefijo}:`)) entries.delete(key)
  }
}

/**
 * Precalienta una clave sin bloquear a nadie: se usa para el prefetch al pasar
 * el puntero por encima de un enlace del menú.
 */
export function precalentar<T>(key: string, fetcher: () => Promise<T>, ttl = TTL_CORTO): void {
  const entry = entries.get(key)
  if (entry && ahora() - entry.at <= ttl) return
  if (inflight.has(key)) return
  void revalidar(key, fetcher).catch(() => {
    // El prefetch es best-effort: si falla, la vista lo reintentará al abrirse.
  })
}
