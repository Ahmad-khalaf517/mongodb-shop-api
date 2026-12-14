import dotenv from 'dotenv'
import { connectDB, disconnectDB, usingMemoryServer } from './db.js'
import { createApp } from './app.js'
import { seed } from './seed-data.js'
import { Product } from './models/product.model.js'

dotenv.config({ quiet: true })
const PORT = Number(process.env.PORT) || 4000

await connectDB()

// The in-memory database starts empty every time, so fill it with sample data.
// With a real database (MONGODB_URI) we only seed when it is empty; use `npm run seed` to reset.
if (usingMemoryServer() || (await Product.estimatedDocumentCount()) === 0) {
  const { products, users, orders } = await seed()
  console.log(`✓  Seeded ${products.length} products, ${users.length} users, ${orders.length} orders`)
}

const server = createApp().listen(PORT, () => {
  console.log(`✓  API running → http://localhost:${PORT}`)
  console.log(`   Test page   → http://localhost:${PORT}/`)
  console.log(`   Try         → http://localhost:${PORT}/api/products?category=audio`)
})

// Ctrl+C: close the server and the database cleanly
async function shutdown() {
  server.close()
  await disconnectDB()
  process.exit(0)
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
