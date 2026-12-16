import { test } from 'node:test'
import assert from 'node:assert/strict'
import { imageList, isImageUrl, withoutRemoved } from './images.js'

const base = 'https://www.scavini.fr/wp-content/uploads/2026/10/pantalon-image-'

test('une seule taille par photo, la plus grande, dans l’ordre d’apparition', () => {
  assert.deepEqual(
    imageList(
      [`${base}1-768x1152.jpg`],
      [`${base}1-100x100.jpg`, `${base}2-100x100.jpg`],
      [`${base}1.jpg`, `${base}2-1000x1250.jpg`],
    ),
    [`${base}1.jpg`, `${base}2-1000x1250.jpg`],
  )
})

test('paramètres de taille et objets Microlink', () => {
  assert.deepEqual(
    imageList({ url: 'https://cdn.shop.com/p/a.jpg?w=200' }, 'https://cdn.shop.com/p/a.jpg?w=1200', 'https://cdn.shop.com/p/b.jpg'),
    ['https://cdn.shop.com/p/a.jpg?w=1200', 'https://cdn.shop.com/p/b.jpg'],
  )
})

test('rejette svg, data: et adresses illisibles', () => {
  assert.deepEqual(imageList(['data:image/gif;base64,R0', 'https://a.com/logo.svg', 'pas une adresse', null]), [])
  assert.ok(isImageUrl('https://a.com/x.JPG?v=2'))
  assert.ok(!isImageUrl('https://a.com/produit/'))
})

test('une photo supprimée ne revient pas, même dans une autre taille', () => {
  const removed = ['https://shop.test/p/sac-100x100.jpg']
  assert.deepEqual(
    withoutRemoved(['https://shop.test/p/sac-1000x1250.jpg', 'https://shop.test/p/sac-dos.jpg'], removed),
    ['https://shop.test/p/sac-dos.jpg'],
  )
  assert.deepEqual(withoutRemoved(['https://a.test/x.jpg'], []), ['https://a.test/x.jpg'])
})
