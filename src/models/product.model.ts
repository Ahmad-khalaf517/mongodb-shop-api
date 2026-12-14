import mongoose, { type InferSchemaType } from 'mongoose'

export const CATEGORIES = ['stationery', 'home', 'audio'] as const
export type Category = (typeof CATEGORIES)[number]

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, enum: CATEGORIES, default: 'home' },
    stock: { type: Number, default: 0, min: 0 },
    tags: [String],
    rating: { type: Number, min: 0, max: 5 },
  },
  { timestamps: true } // adds createdAt and updatedAt
)

export type ProductType = InferSchemaType<typeof productSchema>

// We filter by category and sort by price a lot → one compound index serves both.
productSchema.index({ category: 1, price: 1 })

// Model 'Product' → collection 'products'
export const Product = mongoose.model('Product', productSchema)
