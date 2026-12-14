// npm run seed → reset the database in MONGODB_URI to the sample data
import dotenv from 'dotenv'
import { connectDB, disconnectDB } from './db.js'
import { seed } from './seed-data.js'

dotenv.config({ quiet: true })

if (!process.env.MONGODB_URI) {
  console.log('ℹ  No MONGODB_URI in .env. The in-memory database is seeded automatically by `npm run dev`,')
  console.log('   so there is nothing to seed. Add MONGODB_URI (Atlas or local) to seed a real database.')
  process.exit(0)
}

await connectDB()
const { products, users, orders } = await seed()
console.log(`✓  Seeded ${products.length} products, ${users.length} users (password: password123), ${orders.length} orders`)
await disconnectDB()
