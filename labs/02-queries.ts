// Lab 2 · Query operators, projection, sort, limit (slides 8–9). Run: npm run lab:2
import { startLab, step, endLab } from './_lab.js'

const db = await startLab('Lab 2 · Queries')
const products = db.collection<any>('products')
const show = { projection: { _id: 0, name: 1, category: 1, price: 1, stock: 1, tags: 1, rating: 1 } }

// Small helper: run a filter and print only names, so the output stays short
async function q(label: string, filter: Record<string, unknown>, options: Record<string, unknown> = {}) {
  const docs = await products.find(filter, { ...show, ...options }).toArray()
  step(label, docs.map((d: any) => `${d.name} · $${d.price}${options.projection ? ' · ' + JSON.stringify(d) : ''}`))
}

await q("{ category: 'audio' }", { category: 'audio' })
await q('{ price: { $gt: 20 } }', { price: { $gt: 20 } })
await q('{ price: { $gte: 4, $lte: 10 } }  // a range', { price: { $gte: 4, $lte: 10 } })
await q("{ category: { $ne: 'audio' } }", { category: { $ne: 'audio' } })
await q("{ category: { $in: ['home', 'audio'] } }", { category: { $in: ['home', 'audio'] } })
await q('{ stock: { $gt: 0 }, price: { $lt: 10 } }  // comma = AND', { stock: { $gt: 0 }, price: { $lt: 10 } })
await q('{ $or: [{ price: { $lt: 5 } }, { rating: { $gte: 4.6 } }] }', { $or: [{ price: { $lt: 5 } }, { rating: { $gte: 4.6 } }] })
await q("{ tags: 'gift' }  // array contains", { tags: 'gift' })
await q("{ tags: { $all: ['school', 'gift'] } }  // contains all of these", { tags: { $all: ['school', 'gift'] } })
await q('{ tags: { $size: 0 } }  // empty array', { tags: { $size: 0 } })
await q("{ name: { $regex: '^de', $options: 'i' } }  // starts with 'de'", { name: { $regex: '^de', $options: 'i' } })
await q('{ discount: { $exists: false } }', { discount: { $exists: false } })

// Projection, sort, limit, skip
step(
  'find({}, { projection: { name: 1, rating: 1, _id: 0 } }).sort({ rating: -1 }).limit(3)',
  await products.find({}, { projection: { name: 1, rating: 1, _id: 0 } }).sort({ rating: -1 }).limit(3).toArray()
)
step(
  'find({}).sort({ price: 1 }).skip(3).limit(3)  // page 2 when the page size is 3',
  (await products.find({}).sort({ price: 1 }).skip(3).limit(3).toArray()).map((d) => d.name)
)
step("countDocuments({ category: 'stationery' })", await products.countDocuments({ category: 'stationery' }))
step("distinct('category')", await products.distinct('category'))

// TRY IT:
//  1. Products in stock that cost between 5 and 40, cheapest first.
//  2. Names only, of every product tagged 'school' OR rated below 4.
//  3. The single most expensive audio product. (Hint: sort + limit.)

await endLab()
