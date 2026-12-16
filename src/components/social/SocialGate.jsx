import { useSocial } from '../../state/SocialContext'
import { Brand } from '../Brand'
import { ProfileForm } from './ProfileSetup'

/** Première ouverture depuis l'arrivée des amis : on choisit son pseudo. */
export function SocialGate({ children }) {
  const { profile, profileError } = useSocial()
  if (profile === undefined) return <div className="min-h-dvh bg-night" />
  if (profile === null && !profileError) {
    return (
      <div className="mx-auto flex min-h-dvh max-w-sm flex-col items-center justify-center gap-6 px-6 text-center font-sans text-ink">
        <Brand size="lg" />
        <div className="flex flex-col gap-2">
          <h1 className="m-0 font-display text-xl font-bold">Choisissez votre pseudo</h1>
          <p className="m-0 text-sm text-muted">
            Vos amis vous trouveront grâce à lui. Votre liste n'est visible que par les amis que vous acceptez.
          </p>
        </div>
        <ProfileForm />
      </div>
    )
  }
  return children
}
