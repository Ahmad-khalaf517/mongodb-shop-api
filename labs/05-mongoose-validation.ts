// Lab 5 · Mongoose schema, casting and validation (slides 18–20). Run: npm run lab:5
import { startLab, step, expectError, note, endLab } from './_lab.js'
import { Product } from '../src/models/product.model.js'

await startLab('Lab 5 · Mongoose validation')

// ── Casting: strings from a form become numbers ───────────
// price/stock are strings on purpose (cast to numbers); the `as any` just silences TypeScript for this demo
const lamp = await Product.create({ name: '  Desk lamp XL ', price: '22', category: 'home', stock: '5' } as any)
step("Product.create({ name: '  Desk lamp XL ', price: '22', stock: '5' })", lamp.toObject())
note("price '22' was cast to the number 22, the name was trimmed, and timestamps and __v were added.")

// ── Validation errors: nothing is saved ───────────────────
const err = await expectError("Product.create({ name: '', price: 'abc', category: 'toys', stock: -3 })", () =>
  Product.create({ name: '', price: 'abc', category: 'toys', stock: -3 } as any)
)
step('err.errors  // one message per field', Object.fromEntries(Object.entries(err.errors).map(([k, e]) => [k, (e as Error).message])))

// ── validate() without saving ─────────────────────────────
const draft = new Product({ name: 'Pen pack', price: -1 })
await expectError('new Product({ name: "Pen pack", price: -1 }).validate()', () => draft.validate())

// ── Updates skip validators unless you ask ────────────────
const mug = (await Product.findOne({ name: 'Mug' }))!
const bad = await Product.findByIdAndUpdate(mug._id, { $set: { price: -5 } }, { returnDocument: 'after' })
step('findByIdAndUpdate(id, { $set: { price: -5 } })  // no runValidators', { price: bad!.price })
note('Saved a negative price! Update queries do not run validators by default.')

await expectError('findByIdAndUpdate(id, { $set: { price: -5 } }, { runValidators: true })', () =>
  Product.findByIdAndUpdate(mug._id, { $set: { price: -5 } }, { returnDocument: 'after', runValidators: true })
)

// ── strict mode: unknown fields are dropped ───────────────
const extra = await Product.create({ name: 'Sticker', price: 1, color: 'red' } as any)
step("Product.create({ name: 'Sticker', price: 1, color: 'red' })", { hasColor: 'color' in extra.toObject() })
note('color is not in the schema, so Mongoose ignored it (strict mode).')

// ── Query helpers return Mongoose documents ───────────────
const cheap = await Product.find({ price: { $lt: 10 } }).select('name price -_id').sort('price').lean()
step("Product.find({ price: { $lt: 10 } }).select('name price -_id').sort('price').lean()", cheap)
note('.lean() returns plain objects: faster, good for read-only API responses.')

// TRY IT:
//  1. Add `match: /^[A-Z]/` to the name field in src/models/product.model.js. Which products now fail?
//  2. Add a custom validator: price must have at most 2 decimals.
//  3. Make `tags` required to have at least one entry. What message do you get?

await endLab()
