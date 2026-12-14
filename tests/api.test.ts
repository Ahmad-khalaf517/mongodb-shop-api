// End-to-end API tests against a temporary in-memory MongoDB. Run: npm test
// They never touch your real database: MONGODB_URI is ignored here on purpose.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { connectDB, disconnectDB } from '../src/db.js'
import { createApp } from '../src/app.js'
import { seed } from '../src/seed-data.js'

delete process.env.MONGODB_URI

let server: Server
let base: string
let data: Awaited<ReturnType<typeof seed>>

before(async () => {
  await connectDB({ quiet: true })
  data = await seed()
  server = createApp().listen(0)
  base = `http://localhost:${(server.address() as AddressInfo).port}/api`
})

after(async () => {
  server?.close()
  await disconnectDB()
})

async function api(method: string, path: string, body?: unknown): Promise<{ status: number; body: any }> {
  const res = await fetch(base + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  return { status: res.status, body: text ? JSON.parse(text) : null }
}

test('GET /products returns the 8 seeded products, cheapest first', async () => {
  const { status, body } = await api('GET', '/products')
  assert.equal(status, 200)
  assert.equal(body.total, 8)
  assert.equal(body.items[0].name, 'Pen')
})

test('GET /products filters: category, price range, inStock, search, sort', async () => {
  assert.equal((await api('GET', '/products?category=audio')).body.total, 3)
  assert.equal((await api('GET', '/products?minPrice=20')).body.total, 4)
  assert.equal((await api('GET', '/products?maxPrice=10&inStock=true')).body.total, 3)
  assert.equal((await api('GET', '/products?q=LAMP')).body.items[0].name, 'Desk lamp')
  assert.equal((await api('GET', '/products?sort=-price&limit=1')).body.items[0].name, 'Headphones')
})

test('GET /products?minPrice=abc → 400 (CastError)', async () => {
  const { status, body } = await api('GET', '/products?minPrice=abc')
  assert.equal(status, 400)
  assert.match(body.error, /price/)
})

test('GET /products/:id → 200, bad id → 400, unknown id → 404', async () => {
  const mug = data.products.find((p) => p.name === 'Mug')!
  assert.equal((await api('GET', `/products/${mug.id}`)).body.name, 'Mug')
  assert.equal((await api('GET', '/products/abc')).status, 400)
  assert.equal((await api('GET', '/products/000000000000000000000000')).status, 404)
})

test('POST /products: invalid → 400 with messages, valid → 201', async () => {
  const bad = await api('POST', '/products', { name: '', price: -1, category: 'toys' })
  assert.equal(bad.status, 400)
  assert.deepEqual(Object.keys(bad.body.details).sort(), ['category', 'name', 'price'])

  const good = await api('POST', '/products', { name: 'Ruler', price: '1.5', category: 'stationery' })
  assert.equal(good.status, 201)
  assert.equal(good.body.price, 1.5)
  assert.ok(good.body._id && good.body.createdAt)
})

test('PATCH /products/:id runs validators', async () => {
  const lamp = data.products.find((p) => p.name === 'Desk lamp')!
  assert.equal((await api('PATCH', `/products/${lamp.id}`, { price: -5 })).status, 400)
  const ok = await api('PATCH', `/products/${lamp.id}`, { price: 20 })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.price, 20)
})

test('DELETE /products/:id → 204, then 404', async () => {
  const cable = data.products.find((p) => p.name === 'Cable')!
  assert.equal((await api('DELETE', `/products/${cable.id}`)).status, 204)
  assert.equal((await api('DELETE', `/products/${cable.id}`)).status, 404)
})

test('users: password is hashed and hidden, duplicate email → 409, login works', async () => {
  const created = await api('POST', '/users', { name: 'Nour', email: 'Nour@Shop.dev', password: 'secret-123' })
  assert.equal(created.status, 201)
  assert.equal(created.body.password, undefined)
  assert.equal(created.body.email, 'nour@shop.dev')

  assert.equal((await api('POST', '/users', { name: 'X', email: 'nour@shop.dev', password: 'secret-123' })).status, 409)
  assert.equal((await api('POST', '/users/login', { email: 'nour@shop.dev', password: 'secret-123' })).status, 200)
  assert.equal((await api('POST', '/users/login', { email: 'nour@shop.dev', password: 'nope' })).status, 401)
})

test('POST /orders snapshots prices, computes the total and lowers stock', async () => {
  const ahmad = data.users.find((u) => u.name === 'Ahmad')!
  const mug = data.products.find((p) => p.name === 'Mug')!
  const before = (await api('GET', `/products/${mug.id}`)).body.stock

  const { status, body } = await api('POST', '/orders', { customer: ahmad.id, items: [{ product: mug.id, qty: 2 }] })
  assert.equal(status, 201)
  assert.equal(body.total, 18)
  assert.equal(body.items[0].name, 'Mug')
  assert.equal((await api('GET', `/products/${mug.id}`)).body.stock, before - 2)
})

test('POST /orders rejects bad input and too little stock', async () => {
  const ahmad = data.users.find((u) => u.name === 'Ahmad')!
  const pen = data.products.find((p) => p.name === 'Pen')! // stock 0
  assert.equal((await api('POST', '/orders', { customer: ahmad.id, items: [] })).status, 400)
  assert.equal((await api('POST', '/orders', { customer: ahmad.id, items: [{ product: 'abc', qty: 1 }] })).status, 400)
  assert.equal((await api('POST', '/orders', { customer: ahmad.id, items: [{ product: pen.id, qty: 1 }] })).status, 409)
})

test('GET /orders populates customer and products', async () => {
  const { body } = await api('GET', '/orders?status=paid')
  assert.ok(body.length >= 6)
  assert.ok(body[0].customer.name)
  assert.ok(body[0].items[0].product.name)
})

test('PATCH /orders/:id/status enforces the enum', async () => {
  const order = data.orders.find((o) => o.status === 'pending')!
  assert.equal((await api('PATCH', `/orders/${order.id}/status`, { status: 'shipped' })).status, 400)
  assert.equal((await api('PATCH', `/orders/${order.id}/status`, { status: 'paid' })).body.status, 'paid')
})

test('GET /stats/top-customers matches the slide (Lina 60, Omar 53, Ahmad 47)', async () => {
  // Re-seed so earlier tests (which changed orders) don't affect the numbers
  data = await seed()
  const { body } = await api('GET', '/stats/top-customers')
  assert.deepEqual(body.map((r: any) => [r.name, r.spent]), [['Lina', 60], ['Omar', 53], ['Ahmad', 47]])
})

test('unknown route → 404, malformed JSON → 400', async () => {
  assert.equal((await api('GET', '/nope')).status, 404)
  const res = await fetch(base + '/products', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{bad json' })
  assert.equal(res.status, 400)
})
