import { Router } from 'express'
import type { QueryFilter } from 'mongoose'
import { Product, type Category, type ProductType } from '../models/product.model.js'
import { validateId } from '../middleware/errors.js'

export const productsRouter = Router()

const SORTS = ['price', '-price', 'rating', '-rating', 'name', '-createdAt']
const EDITABLE = ['name', 'price', 'category', 'stock', 'tags', 'rating']
const pick = (obj: Record<string, unknown> | undefined, keys: string[]) =>
  Object.fromEntries(keys.filter((k) => obj?.[k] !== undefined).map((k) => [k, obj![k]]))

// Query-string values arrive as strings (Express 5 "simple" parser), so read them as such
const str = (v: unknown) => (typeof v === 'string' ? v : undefined)

// GET /api/products?category=audio&minPrice=5&maxPrice=50&inStock=true&q=lamp&sort=-price&limit=10&page=1
productsRouter.get('/', async (req, res) => {
  const category = str(req.query.category)
  const minPrice = str(req.query.minPrice)
  const maxPrice = str(req.query.maxPrice)
  const inStock = str(req.query.inStock)
  const q = str(req.query.q)
  const sort = str(req.query.sort) ?? 'price'

  // Build the filter document step by step, exactly like in mongosh
  const filter: QueryFilter<ProductType> = {}
  if (category) filter.category = category as Category // unchecked on purpose: an unknown category just matches nothing
  if (minPrice || maxPrice) {
    const range: Record<string, string> = {}
    if (minPrice) range.$gte = minPrice // Mongoose casts '5' → 5 (or throws a CastError → 400)
    if (maxPrice) range.$lte = maxPrice
    filter.price = range as any
  }
  if (inStock === 'true') filter.stock = { $gt: 0 }
  if (q) filter.name = { $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }

  const limit = Math.min(Number(req.query.limit) || 20, 50)
  const page = Math.max(Number(req.query.page) || 1, 1)

  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort(SORTS.includes(sort) ? sort : 'price')
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ])

  res.json({ filter, page, limit, total, items })
})

// GET /api/products/:id
productsRouter.get('/:id', validateId, async (req, res) => {
  const product = await Product.findById(req.params.id)
  if (!product) return res.status(404).json({ error: 'Product not found' })
  res.json(product)
})

// POST /api/products  → runs schema validation, 201 on success
productsRouter.post('/', async (req, res) => {
  const product = await Product.create(pick(req.body, EDITABLE))
  res.status(201).json(product)
})

// PATCH /api/products/:id  → update only the fields sent
productsRouter.patch('/:id', validateId, async (req, res) => {
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { $set: pick(req.body, EDITABLE) },
    { returnDocument: 'after', runValidators: true } // without runValidators, min: 0 would NOT be checked
  )
  if (!product) return res.status(404).json({ error: 'Product not found' })
  res.json(product)
})

// DELETE /api/products/:id
productsRouter.delete('/:id', validateId, async (req, res) => {
  const product = await Product.findByIdAndDelete(req.params.id)
  if (!product) return res.status(404).json({ error: 'Product not found' })
  res.status(204).end()
})
