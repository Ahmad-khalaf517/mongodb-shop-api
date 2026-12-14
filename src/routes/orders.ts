import { Router } from 'express'
import mongoose, { type QueryFilter } from 'mongoose'
import { Order, type OrderStatus, type OrderType } from '../models/order.model.js'
import { Product } from '../models/product.model.js'
import { User } from '../models/user.model.js'
import { validateId, httpError } from '../middleware/errors.js'

export const ordersRouter = Router()

interface OrderItemInput {
  product: string
  qty: unknown
}

// GET /api/orders?customer=<userId>&status=paid   → populate() fills in the references
ordersRouter.get('/', async (req, res) => {
  const filter: QueryFilter<OrderType> = {}
  if (typeof req.query.customer === 'string') filter.customer = req.query.customer as any
  if (typeof req.query.status === 'string') filter.status = req.query.status as OrderStatus

  const orders = await Order.find(filter)
    .sort({ createdAt: -1 })
    .populate('customer', 'name email') // only bring these fields
    .populate('items.product', 'name category')
  res.json(orders)
})

// GET /api/orders/:id
ordersRouter.get('/:id', validateId, async (req, res) => {
  const order = await Order.findById(req.params.id).populate('customer', 'name email')
  if (!order) return res.status(404).json({ error: 'Order not found' })
  res.json(order)
})

// POST /api/orders  { customer: userId, items: [{ product: productId, qty }] }
ordersRouter.post('/', async (req, res) => {
  const { customer, items } = (req.body ?? {}) as { customer?: string; items?: OrderItemInput[] }
  if (!Array.isArray(items) || items.length === 0) throw httpError(400, 'items must be a non-empty array')
  for (const i of items) {
    if (!mongoose.isValidObjectId(i?.product)) throw httpError(400, `"${i?.product}" is not a valid product id`)
  }
  if (!mongoose.isValidObjectId(customer) || !(await User.exists({ _id: customer }))) {
    throw httpError(400, 'customer must be an existing user id')
  }

  // One query for all products: { _id: { $in: [...] } }
  const products = await Product.find({ _id: { $in: items.map((i) => i.product) } })
  const byId = new Map(products.map((p) => [p.id as string, p]))

  const lines = items.map(({ product, qty }) => {
    const p = byId.get(String(product))
    if (!p) throw httpError(400, `Product ${product} does not exist`)
    const n = Number(qty)
    if (!Number.isInteger(n) || n < 1) throw httpError(400, `qty for ${p.name} must be a whole number ≥ 1`)
    if (p.stock < n) throw httpError(409, `Only ${p.stock} × ${p.name} left in stock`)
    return { product: p._id, name: p.name, price: p.price, qty: n } // snapshot name + price
  })
  const total = lines.reduce((sum, l) => sum + l.price * l.qty, 0)

  const order = await Order.create({ customer, items: lines, total })

  // Lower the stock of every product in one round trip.
  // (In production you would wrap order + stock in a transaction. That's a later lesson.)
  await Product.bulkWrite(
    lines.map((l) => ({ updateOne: { filter: { _id: l.product }, update: { $inc: { stock: -l.qty } } } }))
  )

  res.status(201).json(order)
})

// PATCH /api/orders/:id/status  { status: 'paid' }
ordersRouter.patch('/:id/status', validateId, async (req, res) => {
  const order = await Order.findByIdAndUpdate(
    req.params.id,
    { $set: { status: req.body?.status } },
    { returnDocument: 'after', runValidators: true } // enforces the status enum
  )
  if (!order) return res.status(404).json({ error: 'Order not found' })
  res.json(order)
})
