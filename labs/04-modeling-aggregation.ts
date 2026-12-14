// Lab 4 · Embed vs reference + aggregation pipeline (slides 14–16). Run: npm run lab:4
import { startLab, step, note, endLab } from './_lab.js'

const db = await startLab('Lab 4 · Modeling and aggregation')
const orders = db.collection<any>('orders')

// ── Embedded items + referenced customer ──────────────────
const order = await orders.findOne({}, { projection: { _id: 0, createdAt: 0, updatedAt: 0, __v: 0 } })
step('findOne(orders)  // items are EMBEDDED, customer is a REFERENCE', order)
note('Each item keeps the name and price at purchase time, so old orders stay correct.')

// ── The pipeline from the slide, one stage at a time ──────
const pipeline = [
  { $match: { status: 'paid' } },
  { $group: { _id: '$customer', spent: { $sum: '$total' }, orders: { $sum: 1 } } },
  { $sort: { spent: -1 } },
  { $limit: 3 },
]
step('countDocuments({})  // input', await orders.countDocuments())
for (let i = 1; i <= pipeline.length; i++) {
  const out = await orders.aggregate(pipeline.slice(0, i)).toArray()
  const stageName = Object.keys(pipeline[i - 1])[0]
  step(`after ${stageName}: ${out.length} documents`, i === 1 ? out.map((o) => o.total) : out)
}
note('$group gives us customer ids. Next we join the users collection to get names.')

// ── $lookup: join another collection ──────────────────────
const withNames = await orders
  .aggregate([
    ...pipeline,
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'customer' } },
    { $unwind: '$customer' },
    { $project: { _id: 0, name: '$customer.name', spent: 1, orders: 1 } },
  ])
  .toArray()
step('… + $lookup users + $unwind + $project', withNames)

// ── Another pipeline: best-selling products ───────────────
const bestSellers = await orders
  .aggregate([
    { $unwind: '$items' }, // one document per item
    { $group: { _id: '$items.name', unitsSold: { $sum: '$items.qty' }, revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } } } },
    { $sort: { unitsSold: -1 } },
  ])
  .toArray()
step("aggregate([ $unwind '$items', $group by item name, $sort ])  // best sellers", bestSellers)

// TRY IT:
//  1. Count orders per status ({ $group: { _id: '$status', n: { $sum: 1 } } }).
//  2. Average order total per customer, highest first.
//  3. Move $match AFTER $group in the first pipeline. Does it still work? Why is it slower?

await endLab()
