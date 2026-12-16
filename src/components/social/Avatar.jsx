import { useState } from 'react'

/** Photo de profil (Google) ou, à défaut, initiale sur fond doré. */
export function Avatar({ profile, size = 'size-10' }) {
  const [broken, setBroken] = useState(false)
  const name = profile?.display_name || profile?.username || '?'
  if (profile?.avatar_url && !broken) {
    return (
      <img
        src={profile.avatar_url}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className={`${size} shrink-0 rounded-full bg-photo object-cover`}
      />
    )
  }
  return (
    <span className={`${size} flex shrink-0 items-center justify-center rounded-full bg-gold font-display font-bold text-night`} aria-hidden="true">
      {name.trim().charAt(0).toUpperCase()}
    </span>
  )
}

export const displayName = (profile) => profile?.display_name || profile?.username || ''
