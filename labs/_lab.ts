// Shared helpers for the lab scripts. Each lab: connect → seed fresh data → run steps → disconnect.
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import { inspect } from 'node:util'
import { connectDB, disconnectDB } from '../src/db.js'
import { seed } from '../src/seed-data.js'

dotenv.config({ quiet: true })

const c = { cyan: (s: string) => `\x1b[36m${s}\x1b[0m`, green: (s: string) => `\x1b[32m${s}\x1b[0m`, red: (s: string) => `\x1b[31m${s}\x1b[0m`, dim: (s: string) => `\x1b[2m${s}\x1b[0m`, bold: (s: string) => `\x1b[1m${s}\x1b[0m` }
export const color = c

let stepNo = 0

/** Start a lab: connect, reset the sample data, print a title. Returns the native db (mongosh-style API). */
export async function startLab(title: string) {
  await connectDB({ quiet: true })
  await seed()
  console.log('\n' + c.bold(c.cyan(`━━━ ${title} ━━━`)) + c.dim(`  (database: ${mongoose.connection.name})`))
  return mongoose.connection.db!
}

/** Print a numbered step: the code we run, then its result. */
export function step(code: string, result?: unknown) {
  stepNo++
  console.log('\n' + c.bold(`${stepNo}.`) + ' ' + c.cyan(code))
  if (result !== undefined) console.log(inspect(result, { depth: 5, colors: true, breakLength: 110 }))
}

/** Run something that is SUPPOSED to fail, and print the error nicely. */
export async function expectError(code: string, fn: () => Promise<unknown>) {
  stepNo++
  console.log('\n' + c.bold(`${stepNo}.`) + ' ' + c.cyan(code))
  try {
    await fn()
    console.log(c.red('   (no error?!)'))
  } catch (err) {
    const e = err as any
    console.log(c.red(`   ✕ ${e.name}: ${String(e.message).split('\n')[0]}`))
    return e
  }
}

export const note = (text: string) => console.log(c.dim('   → ' + text))

export async function endLab() {
  console.log('\n' + c.green('✓ Lab finished.') + c.dim(' Change something in this file and run it again.\n'))
  await disconnectDB()
}
