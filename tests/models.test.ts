// Schema tests that need NO database: validate() runs entirely in Mongoose.
// Run: npm run test:models
import { test } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { Product } from '../src/models/product.model.js'
import { User } from '../src/models/user.model.js'
import { Order } from '../src/models/order.model.js'

async function errorsOf(doc: mongoose.Document): Promise<Record<string, string>> {
  try {
    await doc.validate()
    return {}
  } catch (err) {
    return Object.fromEntries(Object.entries((err as mongoose.Error.ValidationError).errors).map(([k, e]) => [k, e.message]))
  }
}

test('a valid product passes, and strings are cast to numbers', async () => {
  const p = new Product({ name: '  Mug ', price: '9', stock: '12' })
  assert.deepEqual(await errorsOf(p), {})
  assert.equal(p.price, 9)
  assert.equal(p.name, 'Mug')
  assert.equal(p.category, 'home') // default
})

test('product rules: required, min, enum and cast errors', async () => {
  const errs = await errorsOf(new Product({ name: '', price: 'abc', category: 'toys', stock: -3 }))
  assert.equal(errs.name, 'Path `name` is required.')
  assert.match(errs.price, /Cast to Number failed for value "abc"/)
  assert.equal(errs.category, '`toys` is not a valid enum value for path `category`.')
  assert.equal(errs.stock, 'Path `stock` (-3) is less than minimum allowed value (0).')
})

test('unknown fields are dropped (strict mode)', () => {
  const p = new Product({ name: 'Sticker', price: 1, color: 'red' } as any)
  assert.equal((p.toObject() as Record<string, unknown>).color, undefined)
})

test('user email is lowercased and the password must be 8+ characters', async () => {
  const u = new User({ name: 'Nour', email: ' NOUR@Shop.dev ', password: 'short' })
  const errs = await errorsOf(u)
  assert.equal(u.email, 'nour@shop.dev')
  assert.match(errs.password, /shorter than the minimum allowed length \(8\)/)
})

test('user JSON never contains the password', () => {
  const u = new User({ name: 'Nour', email: 'n@shop.dev', password: 'whatever-123' })
  assert.equal(JSON.parse(JSON.stringify(u)).password, undefined)
})

test('an order needs items, qty ≥ 1 and a known status', async () => {
  const customer = new mongoose.Types.ObjectId()
  assert.equal((await errorsOf(new Order({ customer, items: [], total: 0 }))).items, 'An order needs at least one item')
  const errs = await errorsOf(
    new Order({ customer, total: 5, status: 'shipped', items: [{ product: new mongoose.Types.ObjectId(), name: 'Pen', price: 2, qty: 0 }] })
  )
  assert.match(errs['items.0.qty'], /less than minimum allowed value \(1\)/)
  assert.match(errs.status, /not a valid enum value/)
})
