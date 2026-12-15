const PREFIX = 'wishlist.'

/** Lecture tolérante : clé absente, JSON corrompu ou stockage indisponible → valeur par défaut. */
export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Quota dépassé ou stockage refusé : les données restent en mémoire.
  }
}
