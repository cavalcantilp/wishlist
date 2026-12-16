import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readProductData } from './productData.js'

test('prix seulement dans le JSON-LD, devise USD erronée sur un site .fr', () => {
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: 'Pantalon',
    image: [{ '@type': 'ImageObject', url: 'https://boutique.fr/1.jpg' }, 'https://boutique.fr/2.jpg'],
    offers: { '@type': 'Offer', price: '220.00', priceCurrency: 'USD' },
  })
  const r = readProductData([ld], 'https://www.boutique.fr/produit/pantalon/')
  assert.equal(r.price, '220.00')
  assert.equal(r.currency, 'EUR')
  assert.deepEqual(r.photos, ['https://boutique.fr/1.jpg', 'https://boutique.fr/2.jpg'])
})

test('graphe @graph, marque, matière, provenance et AggregateOffer', () => {
  const ld = JSON.stringify({
    '@graph': [
      { '@type': 'WebPage' },
      {
        '@type': ['Product'],
        name: 'Montre',
        brand: { '@type': 'Brand', name: 'Marque X' },
        material: 'Acier',
        countryOfOrigin: { '@type': 'Country', name: 'Suisse' },
        offers: [{ '@type': 'AggregateOffer', lowPrice: 199, priceCurrency: 'chf' }],
      },
    ],
  })
  const r = readProductData(['pas du json', ld], 'https://shop.example.ch/x')
  assert.equal(r.price, '199')
  assert.equal(r.currency, 'CHF')
  assert.equal(r.brand, 'Marque X')
  assert.equal(r.material, 'Acier')
  assert.equal(r.origin, 'Suisse')
})

test('contenu échappé en entités HTML et prix à virgule', () => {
  const r = readProductData(['{&quot;@type&quot;:&quot;Product&quot;,&quot;offers&quot;:{&quot;price&quot;:&quot;12,50&quot;,&quot;priceCurrency&quot;:&quot;USD&quot;}}'], 'https://a.com')
  assert.equal(r.price, '12.50')
  assert.equal(r.currency, 'USD')
})

test('aucune donnée produit', () => {
  assert.deepEqual(readProductData(undefined, 'https://a.com'), {})
  assert.deepEqual(readProductData('{"@type":"WebPage"}', 'https://a.com'), {})
})

test('catégorie et fil d’Ariane', () => {
  const raw = [
    JSON.stringify({ '@type': 'Product', name: 'Chino', category: 'Homme > Pantalons' }),
    JSON.stringify({ '@type': 'BreadcrumbList', itemListElement: [{ name: 'Accueil' }, { item: { name: 'Pantalons' } }] }),
  ]
  const data = readProductData(raw, 'https://shop.fr/p')
  assert.equal(data.category, 'Homme > Pantalons / Accueil / Pantalons')
})
