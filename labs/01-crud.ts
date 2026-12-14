// Lab 1 · CRUD with the native driver (slides 7–11). Run: npm run lab:1
// The syntax is almost exactly mongosh: db.collection('products') instead of db.products,
// and every call is awaited.
import mongoose from 'mongoose'
import { startLab, step, expectError, note, endLab } from './_lab.js'

const { ObjectId } = mongoose.Types
const db = await startLab('Lab 1 · Create, Read, Update, Delete')
const products = db.collection<any>('products') // untyped on purpose: we poke at it like mongosh

// ── CREATE ────────────────────────────────────────────────
const one = await products.insertOne({ name: 'Lamp', category: 'home', price: 22, stock: 5 })
step("insertOne({ name: 'Lamp', category: 'home', price: 22, stock: 5 })", one)
note('MongoDB created the _id for us. It is an ObjectId.')
step('insertedId.getTimestamp()', one.insertedId.getTimestamp())

const many = await products.insertMany([
  { name: 'Ruler', category: 'stationery', price: 1 },
  { name: 'Tea pot', category: 'home', price: 18 },
])
step('insertMany([ Ruler, Tea pot ])', many)

await expectError('insertOne({ _id: <an id that already exists>, name: "Copy" })', () =>
  products.insertOne({ _id: one.insertedId, name: 'Copy' })
)
note('E11000 = duplicate key. _id must be unique in a collection.')

// ── READ ──────────────────────────────────────────────────
step('countDocuments({})', await products.countDocuments({}))
step("findOne({ name: 'Mug' })", await products.findOne({ name: 'Mug' }))
step(
  "find({ category: 'home' }, { projection: { name: 1, price: 1, _id: 0 } }).toArray()",
  await products.find({ category: 'home' }, { projection: { name: 1, price: 1, _id: 0 } }).toArray()
)
note('In mongosh the projection is the 2nd argument directly: find(filter, { name: 1 }).')

// ── UPDATE ────────────────────────────────────────────────
step("updateOne({ name: 'Mug' }, { $set: { price: 8 } })", await products.updateOne({ name: 'Mug' }, { $set: { price: 8 } }))
step("updateOne({ name: 'Mug' }, { $inc: { stock: -1 } })", await products.updateOne({ name: 'Mug' }, { $inc: { stock: -1 } }))
step("updateOne({ name: 'Mug' }, { $push: { tags: 'sale' } })", await products.updateOne({ name: 'Mug' }, { $push: { tags: 'sale' } } as any))
step("updateOne({ name: 'Mug' }, { $pull: { tags: 'gift' } })", await products.updateOne({ name: 'Mug' }, { $pull: { tags: 'gift' } } as any))
step("findOne({ name: 'Mug' })  // after the 4 updates", await products.findOne({ name: 'Mug' }, { projection: { _id: 0, createdAt: 0, updatedAt: 0, __v: 0 } }))

step("updateOne({ name: 'Mug' }, { $set: { price: 8 } })  // same value again", await products.updateOne({ name: 'Mug' }, { $set: { price: 8 } }))
note('matchedCount 1 but modifiedCount 0: nothing actually changed.')

step("updateMany({ stock: 0 }, { $set: { tags: ['restock'] } })", await products.updateMany({ stock: 0 }, { $set: { tags: ['restock'] } }))

await expectError("updateOne({ name: 'Mug' }, { price: 8 })  // no operator", () => products.updateOne({ name: 'Mug' }, { price: 8 }))
note('Always use an update operator such as $set. replaceOne() exists if you really mean to replace.')

step(
  "updateOne({ name: 'Webcam' }, { $set: { price: 30 } }, { upsert: true })",
  await products.updateOne({ name: 'Webcam' }, { $set: { price: 30, category: 'audio' } }, { upsert: true })
)
note('upsert: update if it exists, insert if it does not.')

// ── DELETE ────────────────────────────────────────────────
const filter = { stock: 0 }
step('find({ stock: 0 })  // ALWAYS preview first', await products.find(filter, { projection: { name: 1, stock: 1, _id: 0 } }).toArray())
step('deleteMany({ stock: 0 })', await products.deleteMany(filter))
step("deleteOne({ _id: new ObjectId('000000000000000000000000') })  // no match", await products.deleteOne({ _id: new ObjectId('000000000000000000000000') }))
step('countDocuments({})  // what is left', await products.countDocuments({}))

// TRY IT:
//  1. Insert a product with a field no other product has (e.g. color). Does MongoDB complain?
//  2. Give every 'audio' product the tag 'tech' with updateMany + $push. Run it twice: what happens?
//     Then replace $push with $addToSet and run it twice again.
//  3. Delete all products cheaper than 5. Preview with find() first!

await endLab()
