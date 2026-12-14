import { Product } from './models/product.model.js'
import { User } from './models/user.model.js'
import { Order, type OrderStatus } from './models/order.model.js'

// Same products as the slides
export const PRODUCTS = [
  { name: 'Notebook', category: 'stationery', price: 4, stock: 30, tags: ['school'], rating: 4.5 },
  { name: 'Pen', category: 'stationery', price: 2, stock: 0, tags: ['school', 'gift'], rating: 4.1 },
  { name: 'Mug', category: 'home', price: 9, stock: 12, tags: ['kitchen', 'gift'], rating: 4.7 },
  { name: 'Desk lamp', category: 'home', price: 22, stock: 5, tags: ['office'], rating: 4.3 },
  { name: 'Headphones', category: 'audio', price: 59, stock: 8, tags: ['music', 'gift'], rating: 4.6 },
  { name: 'Speaker', category: 'audio', price: 45, stock: 0, tags: ['music'], rating: 3.9 },
  { name: 'Backpack', category: 'stationery', price: 35, stock: 14, tags: ['school', 'travel'], rating: 4.4 },
  { name: 'Cable', category: 'audio', price: 7, stock: 50, tags: [], rating: 3.6 },
]

const USERS = [
  { name: 'Ahmad', email: 'ahmad@shop.dev', password: 'password123' },
  { name: 'Lina', email: 'lina@shop.dev', password: 'password123' },
  { name: 'Omar', email: 'omar@shop.dev', password: 'password123' },
  { name: 'Sara', email: 'sara@shop.dev', password: 'password123' },
]

// Same 8 orders as the aggregation slide: paid totals → Lina 60, Omar 53, Ahmad 47, Sara 12
type OrderSeed = [customer: string, status: OrderStatus, items: [product: string, qty: number][]]
const ORDERS: OrderSeed[] = [
  ['Ahmad', 'paid', [['Notebook', 2], ['Mug', 1]]], // 17
  ['Lina', 'pending', [['Pen', 5]]], // 10
  ['Omar', 'paid', [['Speaker', 1]]], // 45
  ['Ahmad', 'paid', [['Mug', 2], ['Notebook', 3]]], // 30
  ['Sara', 'paid', [['Pen', 6]]], // 12
  ['Lina', 'paid', [['Speaker', 1], ['Cable', 1], ['Pen', 4]]], // 60
  ['Omar', 'paid', [['Pen', 4]]], // 8
  ['Sara', 'pending', [['Mug', 1], ['Notebook', 4]]], // 25
]

/** Wipe the shop collections and insert fresh sample data. Returns what was created. */
export async function seed() {
  await Promise.all([Product.deleteMany({}), User.deleteMany({}), Order.deleteMany({})])

  const products = await Product.insertMany(PRODUCTS)
  // create() (not insertMany) so the pre('save') hook hashes each password
  const users = await User.create(USERS)

  const productByName = Object.fromEntries(products.map((p) => [p.name, p]))
  const userByName = Object.fromEntries(users.map((u) => [u.name, u]))

  const orders = await Order.insertMany(
    ORDERS.map(([customer, status, items]) => {
      const lines = items.map(([name, qty]) => {
        const p = productByName[name]!
        return { product: p._id, name: p.name, price: p.price, qty }
      })
      return { customer: userByName[customer]!._id, status, items: lines, total: lines.reduce((s, l) => s + l.price * l.qty, 0) }
    })
  )

  // Make sure all schema indexes (unique email, compound indexes) exist before we use them
  await Promise.all([Product.syncIndexes(), User.syncIndexes(), Order.syncIndexes()])

  return { products, users, orders }
}
