import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parsePrice, readHtmlPrice } from './price.js'

test('montants lus dans plusieurs formats', () => {
  assert.deepEqual(parsePrice('29,99 €'), { price: '29.99', currency: 'EUR' })
  assert.deepEqual(parsePrice('1 299,00 €'), { price: '1299.00', currency: 'EUR' })
  assert.deepEqual(parsePrice('1.299,00 €'), { price: '1299.00', currency: 'EUR' })
  assert.deepEqual(parsePrice('$1,299.50'), { price: '1299.50', currency: 'USD' })
  assert.deepEqual(parsePrice('R$ 129,90'), { price: '129.90', currency: 'BRL' })
  assert.deepEqual(parsePrice('£5'), { price: '5', currency: 'GBP' })
  assert.deepEqual(parsePrice('1,299 €'), { price: '1299', currency: 'EUR' })
  assert.equal(parsePrice('Prix indisponible'), null)
})

test('page Amazon : le prix à payer, pas le prix barré', () => {
  const html = `
    <span class="a-price a-text-price" data-a-strike="true"><span class="a-offscreen">49,99&nbsp;€</span></span>
    <span class="a-price aok-align-center reinventPricePriceToPayMargin priceToPay"><span class="a-offscreen">34,90&nbsp;€</span><span aria-hidden="true">34<span>90</span></span></span>`
  assert.deepEqual(readHtmlPrice(html), { price: '34.90', currency: 'EUR' })
})

test('page Amazon sans classe priceToPay, ancien bloc et microdonnées', () => {
  assert.deepEqual(readHtmlPrice('<span class="a-price"><span class="a-offscreen">12,50 €</span></span>'), { price: '12.50', currency: 'EUR' })
  assert.deepEqual(readHtmlPrice('<span id="priceblock_ourprice" class="a-size-medium">EUR 19,00</span>'), { price: '19.00', currency: 'EUR' })
  assert.deepEqual(
    readHtmlPrice('<meta itemprop="priceCurrency" content="GBP"><meta itemprop="price" content="8.40">'),
    { price: '8.40', currency: 'GBP' },
  )
  assert.equal(readHtmlPrice('<html><body>rien</body></html>'), null)
})
