import { useEffect, useState } from 'react'
import { currentLocale, useLanguage } from '../../i18n'
import { isIos, isStandalone, pushSupported } from '../../lib/push'
import { useData } from '../../state/DataContext'
import { useSocial } from '../../state/SocialContext'
import { GiftIcon, Icon, ThumbIcon } from '../shared'
import { Avatar, displayName } from './Avatar'

export const BellIcon = (p) => (
  <Icon {...p} d={<><path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9Z" /><path d="M10 19a2 2 0 0 0 4 0" /></>} />
)

/** « il y a 5 minutes », « hier »… dans la langue choisie. */
function timeAgo(at) {
  const format = new Intl.RelativeTimeFormat(currentLocale(), { numeric: 'auto' })
  const minutes = Math.round((at - Date.now()) / 60_000)
  if (Math.abs(minutes) < 60) return format.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (Math.abs(hours) < 24) return format.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (Math.abs(days) < 7) return format.format(days, 'day')
  return new Intl.DateTimeFormat(currentLocale(), { day: 'numeric', month: 'short' }).format(at)
}

/** Les « J'aime » reçus sur mes articles ; ceux arrivés depuis la dernière ouverture sont signalés. */
export function NotificationsPanel({ onClose, onOpenItem }) {
  const { likeEvents, seenAt, markSeen, giftAlerts, giftSeen } = useSocial()
  const { items } = useData()
  const { t } = useLanguage()
  // Ce qui était « nouveau » à l'ouverture le reste tant que la fenêtre est ouverte.
  const [since] = useState(seenAt)
  const [seenBefore] = useState(giftSeen)
  useEffect(() => {
    markSeen()
  }, [markSeen])

  const byId = Object.fromEntries(items.map((i) => [i.id, i]))
  const events = likeEvents.slice(0, 50)

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-night/70" onClick={onClose}>
      <div
        role="dialog"
        aria-label={t('notifications')}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80dvh] w-full max-w-xl flex-col gap-3 overflow-y-auto rounded-t-3xl border-t border-line bg-surface px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <h2 className="m-0 font-display text-xl font-bold text-ink">{t('notifications')}</h2>
        {events.length === 0 && giftAlerts.length === 0 ? (
          <p className="m-0 py-6 text-center font-serif text-sm italic text-muted">{t('noNotifications')}</p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {giftAlerts.map((a) => {
              const fresh = !seenBefore.includes(a.key)
              const name = displayName(a.profile) || `@${a.profile.username}`
              const title = a.title || t('anItem')
              return (
                <li key={a.key} className="flex items-center gap-3 px-1 py-2">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-photo text-gold">
                    <GiftIcon className="size-5" />
                  </span>
                  <span className={`flex-1 text-sm leading-snug ${fresh ? 'font-semibold text-ink' : 'text-ink/85'}`}>
                    {t(a.kind === 'bought' ? 'giftAlertBought' : 'giftAlertGone', { name, title })}
                  </span>
                  {fresh && <span className="size-2.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />}
                </li>
              )
            })}
            {events.map((e) => {
              const item = byId[e.itemId]
              const fresh = e.at > since
              return (
                <li key={`${e.itemId}-${e.profile.user_id}`}>
                  <button
                    onClick={() => item && onOpenItem(item.id)}
                    disabled={!item}
                    className="flex w-full items-center gap-3 rounded-xl px-1 py-2 text-left active:bg-photo/50 disabled:opacity-70"
                  >
                    <span className="relative shrink-0">
                      <Avatar profile={e.profile} />
                      <span className="absolute -right-1 -bottom-1 flex size-5 items-center justify-center rounded-full bg-gold text-night">
                        <ThumbIcon filled className="size-3" />
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className={`text-sm leading-snug ${fresh ? 'font-semibold text-ink' : 'text-ink/85'}`}>
                        {t('likedItem', { name: displayName(e.profile) || `@${e.profile.username}`, title: item?.title || item?.site || t('anItem') })}
                      </span>
                      <span className="text-xs text-muted">{timeAgo(e.at)}</span>
                    </span>
                    {fresh && <span className="size-2.5 shrink-0 rounded-full bg-gold" aria-hidden="true" />}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}

/** Réglage « Me prévenir sur cet appareil » (notifications push). */
export function PushSettings() {
  const { pushOn, setPush } = useSocial()
  const { t } = useLanguage()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!pushSupported()) {
    return <p className="m-0 text-sm text-muted">{isIos() && !isStandalone() ? t('pushIos') : t('pushUnsupported')}</p>
  }
  const blocked = Notification.permission === 'denied'

  const toggle = async (on) => {
    setBusy(true)
    setError('')
    try {
      await setPush(on)
    } catch (e) {
      setError(e?.code === 'denied' || Notification.permission === 'denied' ? t('pushDenied') : t('pushFailed'))
    }
    setBusy(false)
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="flex items-center justify-between gap-3 text-sm text-ink">
        {t('pushToggle')}
        <input
          type="checkbox"
          checked={pushOn}
          disabled={busy || (blocked && !pushOn)}
          onChange={(e) => void toggle(e.target.checked)}
          className="size-5 shrink-0 accent-gold"
        />
      </label>
      {(error || blocked) && <p className="m-0 text-sm text-muted">{error || t('pushDenied')}</p>}
    </div>
  )
}
