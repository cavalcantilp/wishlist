import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allPageImages, productImages } from './pageImages.js'

const page = 'https://www.boutique.fr/products/le-pantalon-moleskine'
const cdn = 'https://cdn.boutique.fr/shooting/le-pantalon-moleskine-v1'

test('images dans srcset, data-*, liens relatifs et JSON de script', () => {
  const html = `
    <img src="/media/a.jpg" srcset="/media/a-400x400.jpg 1x, /media/a-800x800.jpg 2x">
    <div data-zoom="https://x.fr/z.webp?w=2000"></div>
    <script>window.__DATA__={"images":["https:\\/\\/x.fr\\/j.jpg"],"u":"https:\\u002F\\u002Fx.fr\\u002Fk.png"}</script>`
  const found = allPageImages(html, page)
  for (const src of ['https://www.boutique.fr/media/a.jpg', 'https://www.boutique.fr/media/a-800x800.jpg', 'https://x.fr/z.webp?w=2000', 'https://x.fr/j.jpg', 'https://x.fr/k.png']) {
    assert.ok(found.includes(src), src)
  }
})

test('garde les photos de l’article, écarte logo et autres produits, une taille par photo', () => {
  const html = `
    <img src="https://cdn.boutique.fr/logo.png">
    <img src="${cdn}/MARRON_9.jpg?width=360&amp;height=450&amp;focus_crop=1,2" srcset="${cdn}/MARRON_9.jpg?width=720&amp;height=900&amp;focus_crop=1,2 2x">
    <img src="${cdn}/MARRON_5.jpg?width=360&amp;height=450">
    <img src="https://cdn.boutique.fr/shooting/le-pull-parfait-v14/PULL_1.jpg?width=360">
    <script>{"gallery":["${cdn.replaceAll('/', '\\/')}/CAMEL_18.jpg"]}</script>`
  const photos = productImages(html, page, { main: [`${cdn}/CAMEL_18.jpg?width=640&height=800`], title: 'Le Pantalon Moleskine - Asphalte' })
  assert.deepEqual(photos, [`${cdn}/CAMEL_18.jpg`, `${cdn}/MARRON_9.jpg?width=720&height=900&focus_crop=1,2`, `${cdn}/MARRON_5.jpg?width=360&height=450`])
})

test('sans repère, reconnaît les photos par les mots de l’adresse', () => {
  const html = `<img src="https://s.fr/up/pantalon-coupe-classique-moleskine-1.jpg"><img src="https://s.fr/up/pantalon-coupe-classique-moleskine-2.jpg"><img src="https://s.fr/up/chemise-oxford.jpg">`
  assert.deepEqual(productImages(html, 'https://s.fr/produit/pantalon-coupe-classique-moleskine-vert/'), [
    'https://s.fr/up/pantalon-coupe-classique-moleskine-1.jpg',
    'https://s.fr/up/pantalon-coupe-classique-moleskine-2.jpg',
  ])
})

test('rien de reconnaissable : toutes les images de contenu, sans le bruit', () => {
  const html = `<img src="https://s.fr/a.jpg"><img src="https://s.fr/icons/cart.png"><img src="https://s.fr/b.jpg">`
  assert.deepEqual(productImages(html, 'https://s.fr/p/123'), ['https://s.fr/a.jpg', 'https://s.fr/b.jpg'])
})
