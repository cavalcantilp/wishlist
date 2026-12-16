import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n'
import { Icon } from './shared'

const RefreshIcon = (p) => <Icon {...p} strokeWidth={2} d={<><path d="M20 11a8 8 0 1 0-2.3 5.7" /><path d="M20 4v7h-7" /></>} />
const THRESHOLD = 64 // distance (après amortissement) à dépasser pour actualiser
const MAX = 110

/**
 * « Tirer pour actualiser » fait maison : depuis le haut de la page, glisser le doigt vers le bas
 * puis relâcher appelle `onRefresh`. Celui du navigateur est désactivé (overscroll-behavior), sinon
 * il rechargerait toute l'appli et ramènerait sur « Ma liste ».
 */
export function PullToRefresh({ onRefresh }) {
  const { t } = useLanguage()
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const callback = useRef(onRefresh)
  useEffect(() => {
    callback.current = onRefresh
  }, [onRefresh])

  useEffect(() => {
    let startY = null
    let distance = 0
    let busy = false
    const down = (e) => {
      startY = !busy && e.touches.length === 1 && window.scrollY <= 0 ? e.touches[0].clientY : null
    }
    const move = (e) => {
      if (startY == null) return
      const dy = e.touches[0].clientY - startY
      distance = dy > 0 && window.scrollY <= 0 ? Math.min(MAX, dy * 0.5) : 0
      setPull(distance)
    }
    const up = async () => {
      if (startY == null) return
      startY = null
      const reached = distance >= THRESHOLD
      distance = 0
      setPull(0)
      if (!reached) return
      busy = true
      setRefreshing(true)
      try {
        await callback.current()
      } finally {
        busy = false
        setRefreshing(false)
      }
    }
    window.addEventListener('touchstart', down, { passive: true })
    window.addEventListener('touchmove', move, { passive: true })
    window.addEventListener('touchend', up)
    window.addEventListener('touchcancel', up)
    return () => {
      window.removeEventListener('touchstart', down)
      window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up)
      window.removeEventListener('touchcancel', up)
    }
  }, [])

  if (!pull && !refreshing) return null
  const offset = refreshing ? THRESHOLD : pull
  const ready = refreshing || pull >= THRESHOLD
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-30 flex justify-center"
      style={{ transform: `translateY(calc(env(safe-area-inset-top) + ${offset - 40}px))`, transition: pull ? 'none' : 'transform 150ms ease' }}
      role="status"
      aria-label={refreshing ? t('refreshing') : t('pullToRefresh')}
    >
      <span className={`flex size-10 items-center justify-center rounded-full border bg-surface shadow-lg shadow-night ${ready ? 'border-gold text-gold' : 'border-line text-muted'}`}>
        <span className={refreshing ? 'animate-spin' : ''} style={refreshing ? undefined : { transform: `rotate(${pull * 3}deg)` }}>
          <RefreshIcon className="size-5" />
        </span>
      </span>
    </div>
  )
}
