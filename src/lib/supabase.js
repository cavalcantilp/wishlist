import { createClient } from '@supabase/supabase-js'

/**
 * Même projet Supabase que FufsGym (même connexion Google), données dans la table `wishlist_data`.
 * L'URL et la clé « publishable » sont faites pour être embarquées côté client : la sécurité repose sur la RLS.
 */
const SUPABASE_URL = 'https://dychetxsugcbfyxpgxcs.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_BIvb_EdqhuSCD_IhRIT2EA_jaREx1KK'

const REMEMBER_KEY = 'wishlist.rememberMe'

export function getRememberMe() {
  try {
    return localStorage.getItem(REMEMBER_KEY) !== 'false'
  } catch {
    return true
  }
}

export function setRememberMe(remember) {
  try {
    localStorage.setItem(REMEMBER_KEY, String(remember))
  } catch {
    // Stockage indisponible : la session reste en mémoire.
  }
}

/** Session persistante (localStorage) si « Rester connecté », sinon limitée à la session du navigateur. */
const sessionStorageAdapter = {
  getItem: (key) => {
    try {
      return localStorage.getItem(key) ?? sessionStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem: (key, value) => {
    try {
      const target = getRememberMe() ? localStorage : sessionStorage
      const other = getRememberMe() ? sessionStorage : localStorage
      other.removeItem(key)
      target.setItem(key, value)
    } catch {
      // ignoré
    }
  },
  removeItem: (key) => {
    try {
      localStorage.removeItem(key)
      sessionStorage.removeItem(key)
    } catch {
      // ignoré
    }
  },
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: sessionStorageAdapter,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    flowType: 'implicit',
  },
})
