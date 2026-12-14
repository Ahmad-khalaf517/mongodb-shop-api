import mongoose, { type InferSchemaType } from 'mongoose'

const { ObjectId } = mongoose.Schema.Types

// Items are EMBEDDED in the order (read together, small, bounded).
// Each item REFERENCES its product, and keeps a snapshot of the price paid.
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true }, // snapshot, so old invoices stay correct
    price: { type: Number, required: true, min: 0 }, // price at the moment of purchase
    qty: { type: Number, required: true, min: 1 },
  },
  { _id: false }
)

export const ORDER_STATUSES = ['pending', 'paid', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

const orderSchema = new mongoose.Schema(
  {
    customer: { type: ObjectId, ref: 'User', required: true }, // reference: a user has many orders
    items: {
      type: [orderItemSchema],
      validate: { validator: (items: unknown[]) => items.length > 0, message: 'An order needs at least one item' },
    },
    total: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending' },
  },
  { timestamps: true }
)

export type OrderType = InferSchemaType<typeof orderSchema>

orderSchema.index({ customer: 1, createdAt: -1 }) // "my orders, newest first"

export const Order = mongoose.model('Order', orderSchema)
