import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STRINGS } from './strings.js'
import { categoryName } from './categoryNames.js'
import { CATEGORY_TREE } from '../lib/categories.js'

test('chaque langue a tous les textes du français, du même type', () => {
  for (const [lang, dict] of Object.entries(STRINGS)) {
    for (const [key, value] of Object.entries(STRINGS.fr)) {
      assert.ok(key in dict, `${lang} : « ${key} » manque`)
      assert.equal(typeof dict[key], typeof value, `${lang} : « ${key} »`)
    }
    assert.deepEqual(Object.keys(dict).filter((k) => !(k in STRINGS.fr)), [], `${lang} : textes en trop`)
  }
})

test('pluriels', () => {
  assert.equal(STRINGS.fr.itemsCount(1), '1 article')
  assert.equal(STRINGS.br.itemsCount(2), '2 itens')
  assert.equal(STRINGS.it.wishesCount(1), '1 desiderio')
  assert.equal(STRINGS.it.wishesCount(3), '3 desideri')
})

test('toutes les catégories et sous-catégories proposées sont traduites', () => {
  for (const [cat, subs] of Object.entries(CATEGORY_TREE)) {
    for (const name of [cat, ...Object.keys(subs)]) {
      for (const lang of ['en', 'br', 'es', 'it']) assert.notEqual(categoryName(name, lang), undefined, `${name} (${lang})`)
      assert.ok(categoryName(name, 'en') !== name || /^[A-Z][a-z-]+$/.test(name), `${name} sans traduction anglaise`)
    }
  }
  assert.equal(categoryName('Vêtements', 'br'), 'Roupas')
  assert.equal(categoryName('Ma catégorie', 'en'), 'Ma catégorie')
  assert.equal(categoryName('Vêtements', 'fr'), 'Vêtements')
})
