import { useState } from 'react'
import { cropStyle } from '../lib/crop'

/**
 * Photo d'un site marchand. Beaucoup de sites refusent d'afficher leurs images ailleurs que chez eux :
 * on les demande sans indiquer d'où vient la demande, puis, en cas de refus, via un relais d'images
 * (wsrv.nl, qui sert aussi une version allégée). `onBroken` n'est appelé que si les deux échouent.
 */
export function ProductImage({ src, width = 800, onBroken, ...props }) {
  const [viaRelay, setViaRelay] = useState(false)
  const relay = `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=${width}&we&output=webp`
  return (
    <img
      src={viaRelay ? relay : src}
      referrerPolicy="no-referrer"
      onError={() => (viaRelay ? onBroken?.() : setViaRelay(true))}
      draggable={false}
      {...props}
    />
  )
}

/**
 * Photo dans un cadre carré (`position: relative; overflow: hidden`) : recadrée si l'utilisateur l'a
 * recadrée, sinon centrée — `fit="cover"` remplit le cadre, `fit="contain"` montre la photo entière.
 */
export function CroppedImage({ src, crop, fit = 'cover', className = '', ...props }) {
  if (crop?.ratio) {
    return <ProductImage src={src} style={cropStyle(crop, crop.ratio)} className={className} {...props} />
  }
  return <ProductImage src={src} className={`size-full ${fit === 'contain' ? 'object-contain' : 'object-cover'} ${className}`} {...props} />
}
