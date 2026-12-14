import express from 'express'
import cors from 'cors'
import mongoose from 'mongoose'
import { fileURLToPath } from 'node:url'
import { productsRouter } from './routes/products.js'
import { usersRouter } from './routes/users.js'
import { ordersRouter } from './routes/orders.js'
import { statsRouter } from './routes/stats.js'
import { errorHandler, notFound } from './middleware/errors.js'

export function createApp() {
  const app = express()

  app.use(cors()) // lets last session's React app (another port) call this API
  app.use(express.json())
  app.use(express.static(fileURLToPath(new URL('../public', import.meta.url)))) // test page at /

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, database: mongoose.connection.name, state: mongoose.connection.readyState === 1 ? 'connected' : 'not connected' })
  })

  app.use('/api/products', productsRouter)
  app.use('/api/users', usersRouter)
  app.use('/api/orders', ordersRouter)
  app.use('/api/stats', statsRouter)

  app.use(notFound)
  app.use(errorHandler)
  return app
}
