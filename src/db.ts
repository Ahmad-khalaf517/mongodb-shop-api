import mongoose from 'mongoose'
import type { MongoMemoryServer } from 'mongodb-memory-server'

let memoryServer: MongoMemoryServer | null = null

/**
 * Connect to MongoDB.
 * - If MONGODB_URI is set (in .env), connect to that database (Atlas or local).
 * - Otherwise start a temporary in-memory MongoDB, so the project runs with zero setup.
 *   Its data disappears when the process stops.
 */
export async function connectDB({ quiet = false }: { quiet?: boolean } = {}) {
  let uri = process.env.MONGODB_URI

  if (!uri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server')
    memoryServer = await MongoMemoryServer.create()
    uri = memoryServer.getUri('shop')
    if (!quiet) console.log('ℹ  No MONGODB_URI in .env → using a temporary in-memory MongoDB (resets on restart)')
  }

  await mongoose.connect(uri)
  if (!quiet) console.log(`✓  MongoDB connected · database "${mongoose.connection.name}"`)
  return mongoose.connection
}

export const usingMemoryServer = () => memoryServer !== null

export async function disconnectDB() {
  await mongoose.disconnect()
  if (memoryServer) {
    await memoryServer.stop()
    memoryServer = null
  }
}
