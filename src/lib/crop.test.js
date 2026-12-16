import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clampCrop, cropRect, cropStyle, minZoom, pan } from './crop.js'

test('par défaut, une photo portrait remplit le cadre, centrée', () => {
  assert.deepEqual(cropStyle({ zoom: 1, cx: 0.5, cy: 0.5 }, 0.8), { position: 'absolute', width: '100%', height: '125%', left: '0%', top: '-12.5%', maxWidth: 'none' })
})

test('dézoom jusqu’à la photo entière, pas au-delà', () => {
  assert.equal(minZoom(0.8), 0.8)
  const s = cropStyle({ zoom: 0.1, cx: 0.9, cy: 0.9 }, 0.8)
  assert.equal(s.width, '80%')
  assert.equal(s.height, '100%')
  assert.equal(s.left, '10%')
})

test('on ne peut pas faire sortir la photo du cadre', () => {
  assert.deepEqual(clampCrop({ zoom: 2, cx: 0, cy: 1 }, 1), { zoom: 2, cx: 0.25, cy: 0.75 })
  assert.equal(clampCrop({ zoom: 9, cx: 0.5, cy: 0.5 }, 1).zoom, 4)
})

test('glisser le doigt vers la gauche montre la droite de la photo', () => {
  const moved = pan({ zoom: 2, cx: 0.5, cy: 0.5 }, -100, 0, 200, 1)
  assert.equal(moved.cx, 0.75) // photo affichée sur 400 px : 100 px = un quart
})

test('photo de profil : place de la photo paysage zoomée dans le carré', () => {
  const r = cropRect({ zoom: 2, cx: 0.25, cy: 0.5 }, 2)
  assert.deepEqual(r, { left: -0.5, top: -0.5, width: 4, height: 2 })
})
