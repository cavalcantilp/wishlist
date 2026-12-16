import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readMaterial, readOrigin } from './pageText.js'

const scavini = `•⁠  ⁠100 % coton (420 g/m2) de Sidogras (Espagne)
•⁠  ⁠Véritables boutons en corne
•⁠  ⁠Confectionné en Europe`

test('provenance dans un texte de détails (Scavini)', () => {
  assert.equal(readOrigin(scavini), 'Europe')
  assert.equal(readMaterial(scavini), '100 % coton')
})

test('formulations courantes de provenance', () => {
  assert.equal(readOrigin('Fabriqué en France dans nos ateliers.'), 'France')
  assert.equal(readOrigin('Made in Italy'), 'Italy')
  assert.equal(readOrigin('Confectionnée au Portugal.'), 'Portugal')
  assert.equal(readOrigin("Pays d'origine : Italie. Lavage à 30°"), 'Italie')
  assert.equal(readOrigin('Assemblé aux États-Unis'), 'États-Unis')
  assert.equal(readOrigin('Livraison offerte en France'), '')
})

test('composition en plusieurs matières', () => {
  assert.equal(readMaterial('Composition : 80% laine vierge, 20 % cachemire'), '80% laine vierge, 20 % cachemire')
  assert.equal(readMaterial('Réduction de 20 % sur tout le site'), '')
})

test('la provenance s’arrête à la fin de la ligne', () => {
  assert.equal(readOrigin('•  Confectionné en Europe\nTaille & coupe'), 'Europe')
  assert.equal(readOrigin('Fabriqué en France et Italie.'), 'France et Italie')
})
