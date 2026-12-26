# Expense Tracker (MERN)

A full-stack expense management app.

- **Live app:** https://expense-tracker-smoky-zeta-55.vercel.app
- **API base URL:** https://expense-tracker-z41a.onrender.com/api

The API runs on a free server that sleeps when idle, so the first request can take about a minute.

## Features
- Register, login and logout with JWT; passwords hashed with bcrypt
- Dashboard: balance, income, expenses, monthly budget, recent transactions and chart
- Transactions: add, edit, delete, search, combined filters, server-side pagination
- Default and custom categories
- Multiple accounts with individual and combined balances
- Monthly and per-category budgets with warnings at 50, 75, 90 and 100%
- Daily, weekly, monthly and yearly recurring transactions
- Savings goals with progress
- Analytics for week, month, 3 months and year
- CSV export that applies the active filters

## Architecture
- `client/`: React (hooks, Context API for auth), React Router, Recharts, Vite
- `server/`: Node, Express, MongoDB with Mongoose, Zod validation
  - `models.js`: data models
  - `routes.js`, `extras.js`: route handlers
  - `middleware.js`: authentication, validation, central error handler
  - `schemas.js`: request schemas

Money is stored as integers in paise. Balances are calculated from transactions. Every query is scoped to the logged-in user. Recurring transactions are created when the user next accesses the API.

## Security
Zod validation on request bodies and queries, escaped search input, account and category ownership checks, rate limiting on auth routes, Helmet, CORS limited to one origin, 1-day token expiry and CSV formula-injection protection.

## Setup
Requires Node.js (a current LTS or newer) and a MongoDB database.

```bash
cd server
npm install
cp .env.example .env    # fill in the values
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev             # http://localhost:5173
```

## Environment variables
| Where | Name | Purpose |
|---|---|---|
| server | `MONGO_URI` | MongoDB connection string |
| server | `JWT_SECRET` | Long random string for signing tokens |
| server | `CLIENT_ORIGIN` | Frontend address allowed by CORS |
| server | `PORT` | Optional, default 5000 |
| client | `VITE_API_URL` | API base URL ending in `/api`; defaults to `http://localhost:5000/api` |

## API
All paths start with `/api`. Every route except register and login needs `Authorization: Bearer <token>`.

| Method | Path | Purpose | Auth |
|---|---|---|---|
| POST | `/auth/register` | Create account | No |
| POST | `/auth/login` | Get token | No |
| GET, POST | `/transactions` | List (filtered, paginated), create | Yes |
| PATCH, DELETE | `/transactions/:id` | Edit, delete | Yes |
| GET | `/transactions/export` | CSV export | Yes |
| GET, POST | `/accounts` | List with balances, create | Yes |
| PATCH, DELETE | `/accounts/:id` | Edit, delete if unused | Yes |
| GET, POST | `/categories` | List, create | Yes |
| PATCH, DELETE | `/categories/:id` | Rename, delete if unused | Yes |
| GET, PUT | `/budgets` | Month's budgets, set a budget | Yes |
| GET, POST | `/recurring` | List rules, create | Yes |
| DELETE | `/recurring/:id` | Stop a rule | Yes |
| GET, POST | `/goals` | List, create | Yes |
| PATCH, DELETE | `/goals/:id` | Update, delete | Yes |
| GET | `/analytics` | Totals, categories, trend (`from`, `to`, `unit`) | Yes |

List filters: `type`, `category`, `account`, `from`, `to`, `min`, `max` (paise), `q`, `page`, `limit`.

## Testing
```bash
cd server && npm test   # Jest + Supertest: auth, transaction CRUD, user isolation
cd client && npm test   # React Testing Library (Vitest): login, form, list filter
```
The first server test run downloads a temporary MongoDB binary.

## Known limitations
- File attachments are not supported.
- Logout removes the token on the client; the server does not revoke it.
- The token is kept in localStorage.
- Recurrence can be set only when creating a transaction. Rules can be stopped, not edited.
- Budgets can be changed but not deleted.
- Savings goal amounts are updated manually.
- No transfers between accounts.
- Analytics excludes future-dated transactions.
