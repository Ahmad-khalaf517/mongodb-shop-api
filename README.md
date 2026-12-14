# Shop API · MongoDB + Mongoose class example

The runnable companion to the **MongoDB + Mongoose** slides. It uses the same shop as the slides: 8 products, 4 users and 8 orders.

- **`labs/`**: six short scripts you run in class, one per part of the lesson. Each prints every step and its result.
- **`src/`**: a real Express 5 + Mongoose 9 API (products, users, orders, stats) with validation and error handling.
- **`public/index.html`**: a test page at `http://localhost:4000/` to click through the API in class.
- **`tests/`**: automated tests (`npm test`).

## 1 · Requirements

- **Node.js 20.19 or newer** (`node -v`). The project is TypeScript: `npm run typecheck` checks types, `npm run build` compiles to `dist/`.
- Internet on the **first** run only. Without a `MONGODB_URI`, the project downloads a MongoDB server binary (≈ 100 MB) once and caches it.

## 2 · Quick start (no database setup)

```bash
pnpm install
pnpm run dev
```

Open **http://localhost:4000**. With no `.env`, the app starts a temporary **in-memory MongoDB** and fills it with the sample data. Data resets every time you restart, which is ideal for class.

## 3 · Use a real database (Atlas or local)

1. Create a free cluster on **MongoDB Atlas**, add a database user, and allow your IP under *Network Access*.
2. Copy `.env.example` to `.env` and set `MONGODB_URI`. Keep the database name `shop` in the string.
3. Run `pnpm run seed` once to load the sample data, then `pnpm run dev`.
4. Open the same data in **Compass** or **mongosh** with the same connection string.

> `.env` is in `.gitignore`. Never commit a connection string: it contains your password.

## 4 · Class flow: slide → what to run

| Slides | Topic | Run |
|---|---|---|
| 6 | Connecting, `.env` | open `src/db.ts`, `.env.example` |
| 7–11 | Create, Read, Update, Delete | `pnpm run lab:1` |
| 8–9 | Query operators, projection, sort, limit | `pnpm run lab:2` |
| 12–13 | Indexes, `explain()`, unique, compound | `pnpm run lab:3` (20,000 users: COLLSCAN vs IXSCAN) |
| 14–16 | Embed vs reference, aggregation, `$lookup` | `pnpm run lab:4` |
| 18–19 | Mongoose schema, casting, validation | `npm run lab:5`, `pnpm run test:models` |
| 20 | CRUD routes in Express | `src/routes/products.ts`, `pnpm run dev`, then the test page |
| 21–22 | `populate()`, hooks, hashing | `pnpm run lab:6` |
| 23 | The whole flow | test page → place an order → watch stock and top customers change |

Every lab resets the sample data first, so students can run them in any order, as many times as they like. Each lab ends with **TRY IT** tasks.

## 5 · API endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | database name and connection state |
| GET | `/api/products` | `?category=&minPrice=&maxPrice=&inStock=true&q=&sort=price\|-price\|rating\|-rating\|name&limit=&page=` |
| GET | `/api/products/:id` | 400 for a bad id, 404 if missing |
| POST | `/api/products` | 201, or 400 with one message per field |
| PATCH | `/api/products/:id` | `$set` + `runValidators: true` |
| DELETE | `/api/products/:id` | 204 |
| GET | `/api/users` | password never returned |
| POST | `/api/users` | password hashed by `pre('save')`; duplicate email → 409 |
| POST | `/api/users/login` | `{ email, password }` · seeded users use `password123` |
| GET | `/api/orders` | `?customer=&status=` · populated customer and products |
| POST | `/api/orders` | `{ customer, items: [{ product, qty }] }` · snapshots prices, checks and lowers stock |
| PATCH | `/api/orders/:id/status` | `pending` \| `paid` \| `cancelled` |
| GET | `/api/stats/top-customers` | aggregation pipeline from slide 16 + `$lookup` |
| GET | `/api/stats/categories` | count, average price and stock per category |

`requests.http` has ready-made requests for the VS Code **REST Client** extension.

**Errors** are handled in one place, `src/middleware/errors.ts`: ValidationError and CastError → 400, duplicate key (11000) → 409, unknown route → 404.

## 6 · Project structure

```
src/
  db.ts                  connect: MONGODB_URI, or an in-memory MongoDB
  app.ts                 Express app: json, cors, static page, routes, errors
  server.ts              starts the server, seeds the in-memory database
  seed-data.ts / seed.ts sample data (same as the slides)
  models/                product, user (bcrypt hook), order (embedded items + refs)
  routes/                products, users, orders, stats (aggregation)
  middleware/errors.ts   validateId, notFound, errorHandler
labs/                    01-crud … 06-populate-hooks
tests/                   models.test.ts (no DB needed), api.test.ts (in-memory DB)
public/index.html        click-through test page
```

## 7 · Exercises for students

1. **Reviews.** Add `GET/POST /api/products/:id/reviews`. Decide: embed reviews in the product, or a `reviews` collection? Justify with the questions from slide 15.
2. **Validation.** Product names must start with a capital letter (`match`), and price can have at most 2 decimals (custom `validate`).
3. **Index.** Add an index for "orders of one customer by status" and prove it with `explain('executionStats')`.
4. **Aggregation.** `GET /api/stats/sales-by-day`: revenue per day from paid orders (`$dateToString` + `$group`).
5. **Connect the front end.** Point last session's React cart (TanStack Query) at `GET /api/products`, and send checkout to `POST /api/orders`. CORS is already enabled.
6. **Bonus.** Wrap order creation and the stock update in a **transaction** (needs Atlas or a replica set).

## 8 · Troubleshooting

| Problem | Fix |
|---|---|
| First `pnpm run dev` is slow or fails downloading MongoDB | It downloads ≈ 100 MB once. Check your internet, or use Atlas through `MONGODB_URI`. |
| `MongooseServerSelectionError` with Atlas | Add your IP in Atlas → Network Access, and check the username and password in the string. |
| `EADDRINUSE: 4000` | Another app is using port 4000. Set `PORT=4001` in `.env`. |
| Password special characters break the URI | URL-encode them (`@` → `%40`, `#` → `%23`). |
| Slides import `bcrypt`, the project uses `bcryptjs` | Same API. `bcryptjs` is pure JavaScript, so `npm install` never needs build tools on Windows. |
