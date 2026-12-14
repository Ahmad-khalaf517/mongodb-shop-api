import { Router } from 'express'
import { Order } from '../models/order.model.js'
import { Product } from '../models/product.model.js'

export const statsRouter = Router()

// GET /api/stats/top-customers?limit=3  → the aggregation pipeline from the slides
statsRouter.get('/top-customers', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 3, 20)
  const rows = await Order.aggregate([
    { $match: { status: 'paid' } },
    { $group: { _id: '$customer', spent: { $sum: '$total' }, orders: { $sum: 1 } } },
    { $sort: { spent: -1 } },
    { $limit: limit },
    // $lookup = a join: bring the user document for each customer id
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'customer' } },
    { $unwind: '$customer' },
    { $project: { _id: 0, customerId: '$_id', name: '$customer.name', spent: 1, orders: 1 } },
  ])
  res.json(rows)
})

// GET /api/stats/categories  → count, average price and total stock per category
statsRouter.get('/categories', async (req, res) => {
  const rows = await Product.aggregate([
    {
      $group: {
        _id: '$category',
        products: { $sum: 1 },
        avgPrice: { $avg: '$price' },
        totalStock: { $sum: '$stock' },
      },
    },
    { $project: { _id: 0, category: '$_id', products: 1, avgPrice: { $round: ['$avgPrice', 2] }, totalStock: 1 } },
    { $sort: { category: 1 } },
  ])
  res.json(rows)
})
