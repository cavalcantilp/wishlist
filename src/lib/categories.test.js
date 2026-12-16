import { test } from 'node:test'
import assert from 'node:assert/strict'
import { guessCategory, subcategoriesOf } from './categories.js'

test('pantalon Scavini', () => {
  assert.deepEqual(
    guessCategory({
      title: 'Pantalon Coupe Classique S2 / Moleskine | Scavini',
      url: 'https://www.scavini.fr/produit/pantalon-coupe-classique-s2-moleskine-vert/',
    }),
    { category: 'Vêtements', subcategory: 'Pantalon' },
  )
})

test('sous-catégorie limitée à la catégorie choisie', () => {
  assert.deepEqual(guessCategory({ title: 'Casque sans fil à réduction de bruit' }, 'Électronique'), {
    category: 'Électronique',
    subcategory: 'Casque & écouteurs',
  })
  assert.deepEqual(guessCategory({ title: 'Casque sans fil' }, 'Beauté'), { category: 'Beauté', subcategory: '' })
})

test('mots anglais et adresse', () => {
  assert.equal(guessCategory({ title: 'Classic Leather Loafers' }).subcategory, 'Mocassins')
  assert.equal(guessCategory({ url: 'https://shop.example.com/men/t-shirts/white-tee-123' }).subcategory, 'T-shirt')
  assert.equal(guessCategory({ title: 'Jean 501 Original' }).subcategory, 'Jean')
})

test('rien de reconnaissable', () => {
  assert.deepEqual(guessCategory({ title: 'Article mystère' }), { category: '', subcategory: '' })
  assert.ok(subcategoriesOf('Vêtements').includes('Pantalon'))
})

test('matière et provenance : uniquement pour les vêtements', async () => {
  const { hasMaterial } = await import('./categories.js')
  assert.equal(hasMaterial('Vêtements'), true)
  assert.equal(hasMaterial('Maison'), false)
  assert.equal(hasMaterial(''), false)
})
