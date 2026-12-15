import { useState } from 'react'
import { getRememberMe } from '../lib/supabase'
import { useAuth } from '../state/AuthContext'
import { Brand } from './Brand'

const inputClass =
  'h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink placeholder:text-muted focus:border-gold focus:outline-none'

const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true">
    <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8z" />
    <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8l4-3.1z" />
    <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z" />
  </svg>
)

export function AuthScreen() {
  const { signIn, signUp, signInWithGoogle } = useAuth()
  const [mode, setMode] = useState('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(getRememberMe)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [info, setInfo] = useState(null)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    const message = await (mode === 'signIn' ? signIn : signUp)(email.trim(), password, remember)
    if (message) setError(message)
    else if (mode === 'signUp') setInfo('Compte créé. Si un e-mail de confirmation vous est envoyé, ouvrez-le puis connectez-vous.')
    setBusy(false)
  }

  const google = async () => {
    setBusy(true)
    setError(null)
    const message = await signInWithGoogle(remember)
    if (message) {
      setError(message)
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6 py-10 font-sans text-ink">
      <div className="flex flex-col items-center gap-3 text-center">
        <Brand size="lg" />
        <p className="m-0 font-serif text-sm italic text-muted">« Chaque envie à sa place, sur tous vos appareils. »</p>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={() => void google()}
        className="flex h-12 items-center justify-center gap-3 rounded-xl bg-ink font-medium text-night disabled:opacity-60"
      >
        <GoogleIcon />
        Continuer avec Google
      </button>

      <div className="flex items-center gap-3 text-xs text-muted">
        <span className="h-px flex-1 bg-line" />
        ou par e-mail
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          E-mail
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </label>
        <label className="flex flex-col gap-1 text-xs text-muted">
          Mot de passe
          <input
            type="password"
            autoComplete={mode === 'signIn' ? 'current-password' : 'new-password'}
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-5 accent-gold" />
          Rester connecté
        </label>
        {error && <p className="m-0 text-sm text-gold">{error}</p>}
        {info && <p className="m-0 text-sm text-muted">{info}</p>}
        <button type="submit" disabled={busy} className="h-12 rounded-xl bg-gold font-semibold text-night disabled:opacity-60">
          {busy ? 'Un instant…' : mode === 'signIn' ? 'Se connecter' : 'Créer mon compte'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === 'signIn' ? 'signUp' : 'signIn')
          setError(null)
          setInfo(null)
        }}
        className="h-11 text-sm text-muted underline underline-offset-4"
      >
        {mode === 'signIn' ? 'Pas encore de compte ? Créer un compte' : 'Déjà un compte ? Se connecter'}
      </button>
    </div>
  )
}
