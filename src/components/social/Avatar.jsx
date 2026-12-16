import { useState } from 'react'

/** Photo de profil (choisie, ou celle du compte Google) ou, à défaut, initiale sur fond doré. */
export function Avatar({ profile, size = 'size-10' }) {
  // Retenue par adresse : une nouvelle photo est réessayée même si l'ancienne ne se chargeait pas.
  const [brokenUrl, setBrokenUrl] = useState(null)
  const name = profile?.display_name || profile?.username || '?'
  if (profile?.avatar_url && profile.avatar_url !== brokenUrl) {
    return (
      <img
        src={profile.avatar_url}
        alt=""
        referrerPolicy="no-referrer"
        onError={() => setBrokenUrl(profile.avatar_url)}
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
