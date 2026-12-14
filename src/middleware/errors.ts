import type { NextFunction, Request, Response } from 'express'
import mongoose from 'mongoose'

export interface HttpError extends Error {
  status: number
}

// Rejects bad ids early: /api/products/abc → 400 instead of a CastError deep in Mongoose
export function validateId(req: Request, res: Response, next: NextFunction) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: `"${req.params.id}" is not a valid id` })
  }
  next()
}

export function notFound(req: Request, res: Response) {
  res.status(404).json({ error: `No route for ${req.method} ${req.originalUrl}` })
}

// Express 5 sends errors from async routes here automatically (no try/catch needed in routes).
// Express recognises an error handler by its 4 parameters, so `next` must stay.
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  // Schema rules failed (required, min, enum, cast…) → 400 with one message per field
  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.fromEntries(Object.entries(err.errors).map(([path, e]) => [path, e.message]))
    return res.status(400).json({ error: 'ValidationError', details })
  }
  // A value could not be converted, e.g. ?minPrice=abc or a bad id inside a body
  if (err instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: `Invalid value for "${err.path}": ${JSON.stringify(err.value)}` })
  }
  // Unique index violated, e.g. an email that already exists
  if (err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate value', fields: err.keyValue })
  }
  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body is not valid JSON' })
  }
  if (err.status) {
    return res.status(err.status).json({ error: err.message })
  }
  console.error(err)
  res.status(500).json({ error: 'Something went wrong on the server' })
}

// Small helper so routes can `throw httpError(409, '...')`
export function httpError(status: number, message: string): HttpError {
  return Object.assign(new Error(message), { status })
}
