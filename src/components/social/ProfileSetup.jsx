import { useState } from 'react'
import { useLanguage } from '../../i18n'
import { useAuth } from '../../state/AuthContext'
import { suggestUsername, useSocial } from '../../state/SocialContext'

const inputClass =
  'h-12 w-full rounded-xl border border-line bg-surface px-3.5 text-base text-ink placeholder:text-muted focus:border-gold focus:outline-none'

/** Choix (ou changement) du pseudo et du nom affiché à ses amis. */
export function ProfileForm({ onDone, submitLabel }) {
  const { t } = useLanguage()
  const { user } = useAuth()
  const { profile, saveProfile } = useSocial()
  const [username, setUsername] = useState(profile?.username ?? suggestUsername(user))
  const [displayName, setDisplayName] = useState(profile?.display_name ?? user?.user_metadata?.full_name ?? '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setSaving(true)
    const problem = await saveProfile({ username, displayName })
    setSaving(false)
    if (problem) setError(problem)
    else onDone?.()
  }

  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-3 text-left">
      <label className="flex flex-col gap-1 text-sm text-muted">
        {t('username')}
        <div className="relative">
          <span className="absolute top-1/2 left-3.5 -translate-y-1/2 text-muted">@</span>
          <input
            value={username}
            onChange={(e) => {
              setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ''))
              setError('')
            }}
            maxLength={20}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            className={`${inputClass} pl-8`}
            placeholder={t('usernameExample')}
          />
        </div>
      </label>
      <label className="flex flex-col gap-1 text-sm text-muted">
        {t('displayName')}
        <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} className={inputClass} placeholder={t('firstName')} />
      </label>
      {error && <p className="m-0 text-sm text-red-300">{error}</p>}
      <button disabled={saving} className="h-12 rounded-xl bg-gold font-semibold text-night disabled:opacity-60">
        {saving ? t('saving') : submitLabel ?? t('continue')}
      </button>
    </form>
  )
}
