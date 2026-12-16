import { useRef, useState } from 'react'
import { useLanguage } from '../../i18n'
import { cropRect } from '../../lib/crop'
import { useSocial } from '../../state/SocialContext'
import { CropEditor } from '../CropEditor'
import { Icon } from '../shared'
import { Avatar } from './Avatar'

const CameraIcon = (p) => (
  <Icon {...p} d={<><path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="3.5" /></>} />
)
const SIZE = 320

/** Image carrée recadrée, en JPEG léger, prête à être envoyée. */
async function renderAvatar(src, crop) {
  const img = new Image()
  img.src = src
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1F1B3D'
  ctx.fillRect(0, 0, SIZE, SIZE)
  const { left, top, width, height } = cropRect(crop, crop.ratio)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, left * SIZE, top * SIZE, width * SIZE, height * SIZE)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob'))), 'image/jpeg', 0.85))
}

/** Photo de profil : choisir une image du téléphone, la recadrer en rond, l'envoyer. */
export function AvatarPicker({ profile }) {
  const { uploadAvatar, removeAvatar } = useSocial()
  const { t } = useLanguage()
  const input = useRef(null)
  const [src, setSrc] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const close = () => {
    if (src) URL.revokeObjectURL(src)
    setSrc(null)
  }

  const save = async (crop) => {
    const source = src
    setSrc(null)
    setBusy(true)
    setError('')
    try {
      await uploadAvatar(await renderAvatar(source, crop))
    } catch (e) {
      setError(e?.name === 'EncodingError' ? t('photoUnreadable') : t('photoUploadFailed'))
    }
    URL.revokeObjectURL(source)
    setBusy(false)
  }

  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={t('changePhoto')}
        className="relative shrink-0 rounded-full disabled:opacity-60"
      >
        <Avatar profile={profile} size="size-16" />
        <span className="absolute -right-0.5 -bottom-0.5 flex size-7 items-center justify-center rounded-full border-2 border-surface bg-gold text-night">
          <CameraIcon className="size-4" />
        </span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5">
        <button type="button" onClick={() => input.current?.click()} disabled={busy} className="py-1 text-left text-sm text-ink underline-offset-4 active:underline">
          {busy ? t('uploadingPhoto') : t('changePhoto')}
        </button>
        {profile.avatar_url && !busy && (
          <button
            type="button"
            onClick={async () => {
              setBusy(true)
              try {
                await removeAvatar()
              } catch {
                setError(t('photoUploadFailed'))
              }
              setBusy(false)
            }}
            className="py-1 text-left text-sm text-muted underline-offset-4 active:underline"
          >
            {t('removePhoto')}
          </button>
        )}
        {error && <p className="m-0 text-sm text-red-300">{error}</p>}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) {
            setError('')
            setSrc(URL.createObjectURL(file))
          }
        }}
      />
      {src && <CropEditor src={src} round onCancel={close} onSave={(crop) => void save(crop)} />}
    </div>
  )
}
