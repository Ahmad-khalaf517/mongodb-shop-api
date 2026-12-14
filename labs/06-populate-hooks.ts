// Lab 6 · References, populate() and middleware (slides 21–22). Run: npm run lab:6
import { startLab, step, expectError, note, endLab } from './_lab.js'
import { User } from '../src/models/user.model.js'
import { Order } from '../src/models/order.model.js'

await startLab('Lab 6 · populate() and hooks')

// ── pre('save') hook hashes the password ──────────────────
const user = await User.create({ name: 'Nour', email: 'NOUR@Shop.dev', password: 'my-secret-123' })
step("User.create({ name: 'Nour', email: 'NOUR@Shop.dev', password: 'my-secret-123' })", {
  email: user.email,
  passwordStored: user.password,
})
note('email was lowercased by the schema; the password is a bcrypt hash, not the plain text.')
step("user.checkPassword('my-secret-123')", await user.checkPassword('my-secret-123'))
step("user.checkPassword('wrong')", await user.checkPassword('wrong'))
step('JSON.stringify(user)  // what the API sends', JSON.parse(JSON.stringify(user)))
note('toJSON removes the password hash from API responses.')

await expectError("User.create({ name: 'Copy', email: 'nour@shop.dev', password: '12345678' })", () =>
  User.create({ name: 'Copy', email: 'nour@shop.dev', password: '12345678' })
)
note('unique: true is an index, not a validator: duplicates fail with E11000 from MongoDB.')

// ── populate(): follow references ─────────────────────────
const raw = (await Order.findOne({ status: 'paid' }).lean())!
step('Order.findOne()  // without populate', { customer: raw.customer, firstItemProduct: raw.items[0].product })

const full = (await Order.findById(raw._id)
  .populate('customer', 'name email')
  .populate('items.product', 'name category stock')
  .lean())!
step(".populate('customer', 'name email').populate('items.product', 'name category stock')", {
  customer: full.customer,
  items: full.items,
})
note('populate() runs one extra query per path and swaps each id for the document.')

// ── Reverse direction: all orders of one customer ─────────
const ahmad = (await User.findOne({ email: 'ahmad@shop.dev' }))!
const ahmadOrders = await Order.find({ customer: ahmad._id }).select('total status -_id').lean()
step("Order.find({ customer: ahmad._id })  // the user does NOT store an orders array", ahmadOrders)

// TRY IT:
//  1. Add a pre('save') hook to Product that sets the name to Title Case.
//  2. Add a virtual `itemsCount` to the order schema and print it.
//  3. Throw an Error inside a pre('save') hook when price > 1000. What does create() return?

await endLab()
