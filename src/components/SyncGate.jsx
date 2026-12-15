import { useAuth } from '../state/AuthContext'
import { useSync } from '../state/SyncContext'
import { AuthScreen } from './AuthScreen'
import { Brand } from './Brand'

const Centered = ({ children }) => (
  <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 px-6 text-center font-sans text-ink">
    {children}
  </div>
)

/** Affiche l'appli seulement une fois connecté et la première synchronisation terminée. */
export function SyncGate({ children }) {
  const { user, loading } = useAuth()
  const { ready, conflict, resolveConflict } = useSync()

  if (loading) return <div className="min-h-dvh bg-night" />
  if (!user) return <AuthScreen />

  if (!ready) {
    return (
      <Centered>
        <Brand size="lg" />
        <p className="m-0 font-serif text-sm italic text-muted">Synchronisation de vos envies…</p>
      </Centered>
    )
  }

  if (conflict) {
    return (
      <Centered>
        <Brand size="lg" />
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-display text-xl font-bold">Deux versions de votre liste</h1>
          <p className="m-0 text-sm text-muted">
            Cet appareil et votre compte contiennent chacun des modifications différentes. Quelle version voulez-vous garder ?
          </p>
        </div>
        <div className="flex w-full flex-col gap-2">
          <button type="button" onClick={() => void resolveConflict('cloud')} className="h-12 rounded-xl bg-gold font-semibold text-night">
            Garder la version du compte
          </button>
          <button type="button" onClick={() => void resolveConflict('device')} className="h-12 rounded-xl border border-line text-ink">
            Garder celle de cet appareil
          </button>
        </div>
      </Centered>
    )
  }

  return children
}
