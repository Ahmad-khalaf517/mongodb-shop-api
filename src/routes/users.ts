import { Router } from 'express'
import { User } from '../models/user.model.js'

export const usersRouter = Router()

// GET /api/users  (password is removed by the schema's toJSON transform)
usersRouter.get('/', async (req, res) => {
  const users = await User.find().sort({ name: 1 })
  res.json(users)
})

// POST /api/users  { name, email, password }  → the pre('save') hook hashes the password
usersRouter.post('/', async (req, res) => {
  const { name, email, password } = req.body ?? {}
  const user = await User.create({ name, email, password })
  res.status(201).json(user)
})

// POST /api/users/login  { email, password }  → checks the hash (teaching demo, no tokens)
usersRouter.post('/login', async (req, res) => {
  const { email, password } = req.body ?? {}
  const user = await User.findOne({ email: String(email ?? '').toLowerCase() })
  if (!user || !(await user.checkPassword(String(password ?? '')))) {
    return res.status(401).json({ error: 'Wrong email or password' })
  }
  res.json({ ok: true, user })
})
