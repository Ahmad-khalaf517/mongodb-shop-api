// Lab 3 · Indexes and explain() (slides 12–13). Run: npm run lab:3
// We create 20,000 users, then compare the same query without and with an index.
import { startLab, step, expectError, note, endLab, color } from './_lab.js'

const db = await startLab('Lab 3 · Indexes')
const users = db.collection<any>('lab_users')
await users.drop().catch(() => {}) // start clean if the collection exists

const N = 20_000
const docs = Array.from({ length: N }, (_, i) => ({ email: `user${i + 1}@shop.dev`, name: `User ${i + 1}`, age: 18 + (i % 50) }))
await users.insertMany(docs)
step(`insertMany(${N.toLocaleString()} users)`, await users.countDocuments())

const query = { email: 'user14742@shop.dev' }

// Find the plan stage names anywhere in explain() output (its shape differs between MongoDB versions)
function stages(plan: any, out: string[] = []): string[] {
  if (plan && typeof plan === 'object') {
    if (typeof plan.stage === 'string') out.push(plan.stage)
    for (const v of Object.values(plan)) stages(v, out)
  }
  return [...new Set(out)]
}
async function explainFind(label: string) {
  const t0 = performance.now()
  const found = await users.findOne(query)
  const ms = (performance.now() - t0).toFixed(1)
  const ex = await users.find(query).explain('executionStats')
  const s = ex.executionStats
  step(label, {
    found: found?.name,
    stages: stages(ex.queryPlanner.winningPlan).join(' → '),
    totalDocsExamined: s.totalDocsExamined,
    totalKeysExamined: s.totalKeysExamined,
    timeMs: Number(ms),
  })
}

await explainFind("find({ email: 'user14742@shop.dev' })  // NO index")
note(`COLLSCAN: MongoDB read all ${N.toLocaleString()} documents.`)

step("createIndex({ email: 1 }, { unique: true })", await users.createIndex({ email: 1 }, { unique: true }))

await explainFind("find({ email: 'user14742@shop.dev' })  // WITH index")
note('IXSCAN: MongoDB walked the sorted index and read 1 document.')

step('getIndexes()', (await users.indexes()).map((i) => ({ name: i.name, key: i.key, unique: i.unique ?? false })))

await expectError("insertOne({ email: 'user1@shop.dev' })  // duplicate", () => users.insertOne({ email: 'user1@shop.dev' }))
note('The unique index also protects the data: no two users with the same email.')

// Compound index: equality first, then the sort field
await users.createIndex({ age: 1, name: 1 })
const ex2 = await users.find({ age: 30 }).sort({ name: 1 }).explain('executionStats')
step('find({ age: 30 }).sort({ name: 1 })  with index { age: 1, name: 1 }', {
  stages: stages(ex2.queryPlanner.winningPlan).join(' → '),
  returned: ex2.executionStats.nReturned,
  totalDocsExamined: ex2.executionStats.totalDocsExamined,
})
note('No SORT stage: the index already keeps names in order for each age.')

console.log(color.dim('\n   Cost of indexes: every insert/update must also update each index. Index what you query often.'))
await users.drop()

// TRY IT:
//  1. Query { name: 'User 14742' }. Is there an index for name? Check the stages.
//  2. Query { age: 30 } with .sort({ email: 1 }). Do you see a SORT stage now? Why?
//  3. Change N to 200_000 and compare timeMs without and with the index.

await endLab()
