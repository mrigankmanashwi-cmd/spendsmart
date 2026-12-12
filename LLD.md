# SpendSmart: Low-Level Design (LLD)

**Author:** Mrigank Manashwi | **Version:** 1.0 | **Date:** 12 December 2026

Related documents: [PRD.md](PRD.md) (requirements) and [HLD.md](HLD.md) (architecture).

## 1. Purpose

This document describes how SpendSmart is built at module level: folder structure, schemas, validation rules, API contracts, key algorithms, middleware, frontend components and configuration.

## 2. Repository Structure

```
spendsmart/
├── PRD.md  HLD.md  LLD.md  README.md
├── docker-compose.yml          local MongoDB
├── package.json                root scripts: setup, dev
├── scripts/
│   ├── setup.js                creates .env files, installs packages
│   └── dev.js                  runs server and client together
├── server/
│   ├── .env.example
│   └── src/
│       ├── index.js            connects to MongoDB, starts the server
│       ├── app.js              middleware and route wiring
│       ├── config.js           reads and checks environment variables
│       ├── models/             User.js, Expense.js, LlmUsage.js
│       ├── middleware/         logger.js, auth.js, validate.js, rateLimit.js, errorHandler.js
│       ├── routes/             auth.js, expenses.js
│       ├── services/           llm.js
│       └── utils/              AppError.js, closures.js
└── client/
    ├── .env.example
    └── src/
        ├── main.jsx            entry, providers
        ├── App.jsx             route table and protected routes
        ├── AuthContext.jsx     login state
        ├── api.js              fetch wrapper
        ├── styles.css
        ├── pages/              AuthPage, Dashboard, Summary, Assistant
        ├── components/         Layout, QuickAdd, ManualForm, ExpenseList, ExpenseCard
        └── hooks/              useDebounce.js
```

## 3. Configuration (`server/src/config.js`)

The server stops at start-up if a required variable is missing.

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `MONGO_URI` | yes | none | MongoDB connection string |
| `JWT_SECRET` | yes | none | Secret used to sign tokens |
| `LLM_API_KEY` | yes | none | Key for the LLM provider |
| `LLM_BASE_URL` | no | Gemini OpenAI-compatible URL | Provider endpoint |
| `LLM_MODEL` | no | `gemini-3.5-flash-lite` | Model name |
| `CLIENT_ORIGIN` | no | `http://localhost:5173` | Allowed CORS origin |
| `PORT` | no | `5000` | Server port (set to 5001 locally) |

Client: `VITE_API_URL` (default `http://localhost:5000/api`).

## 4. Database Schemas (Mongoose)

### User

| Field | Type | Rules |
|---|---|---|
| name | String | required, trimmed |
| email | String | required, unique, lowercase, trimmed |
| passwordHash | String | required |
| createdAt, updatedAt | Date | automatic |

### Expense

| Field | Type | Rules |
|---|---|---|
| user | ObjectId (ref User) | required, indexed |
| amount | Number | required, min 0 |
| category | String | enum: food, travel, shopping, bills, entertainment, health, other. Default other |
| note | String | trimmed, default empty |
| date | Date | default now |
| source | String | enum: manual, llm. Default manual |
| createdAt, updatedAt | Date | automatic |

Index: `{ user: 1, date: -1 }`.

### LlmUsage

| Field | Type | Rules |
|---|---|---|
| user | ObjectId (ref User) | required, indexed |
| kind | String | enum: parse, chat |
| model | String | model name used |
| promptTokens, completionTokens, totalTokens | Number | default 0 |

## 5. Request Validation Rules (Zod)

| Schema | Fields |
|---|---|
| register | `name` min 2 characters, `email` valid email, `password` min 6 characters |
| login | `email` valid email, `password` min 1 character |
| expense (create and update) | `amount` coerced number greater than 0, `category` from the enum (default other), `note` max 200 (default empty), `date` optional coerced date |
| parse | `text` 3 to 300 characters |
| chat | `question` 2 to 300 characters |
| parsed LLM expense | `amount` positive number, `category` from the enum, `note` max 200, `date` matching `YYYY-MM-DD` |
| tool: get_total_by_category | `month` matching `YYYY-MM`, `category` from the enum or `all` (optional) |
| tool: get_recent_expenses | `limit` integer 1 to 10 (optional) |

The `validate(schema)` middleware replaces `req.body` with the parsed result, or passes an `AppError(400, ...)` listing the problems.

## 6. Middleware

| Order | Middleware | File | Behaviour |
|---|---|---|---|
| 1 | CORS | `app.js` | Allows only `CLIENT_ORIGIN` |
| 2 | `express.json({ limit: "10kb" })` | `app.js` | Parses JSON, rejects large bodies |
| 3 | `logger` | `middleware/logger.js` | Logs method, URL, status and duration when the response finishes |
| 4 | `requireAuth` | `middleware/auth.js` | Reads `Authorization: Bearer <token>`, verifies it, sets `req.user = { id }`. Otherwise 401 |
| 5 | `authLimiter` | `middleware/rateLimit.js` | Register and login: 50 requests per 15 minutes per IP |
| 6 | `llmLimiter` | `middleware/rateLimit.js` | Parse and chat: 10 requests per minute, keyed by user id. Returns 429 |
| 7 | `validate(schema)` | `middleware/validate.js` | Zod body check, 400 on failure |
| last | `notFound`, `errorHandler` | `middleware/errorHandler.js` | Unknown routes return 404. Errors become JSON responses |

`asyncHandler` (in `utils/AppError.js`) wraps async route functions so rejected promises reach `errorHandler`.

### Error mapping (`errorHandler`)

| Condition | Status | Message |
|---|---|---|
| `AppError` with a status | that status | its own message |
| Mongoose `CastError` (bad id) | 400 | Invalid id |
| Mongo duplicate key (code 11000) | 409 | Email already registered |
| Mongoose `ValidationError` | 400 | error message |
| Status 500 or above | as set | generic "Something went wrong on the server" (details are only logged) |

## 7. API Contracts

All routes are under `/api`. Routes marked with a lock need `Authorization: Bearer <token>`.

### 7.1 Auth

**POST /auth/register** returns 201:
```json
{ "token": "<jwt>", "user": { "id": "...", "name": "Asha", "email": "asha@example.com" } }
```
Errors: 400 invalid body, 409 email already registered.

**POST /auth/login** returns 200 with the same shape. Error: 401 "Invalid email or password" for both unknown email and wrong password.

**GET /auth/me** (locked) returns 200 `{ "user": { ... } }`. Error: 401.

### 7.2 Expenses (all locked)

**GET /expenses?month=YYYY-MM&category=food** returns 200, sorted by date descending:
```json
{ "expenses": [ { "_id": "...", "amount": 250, "category": "food", "note": "Lunch", "date": "2026-12-11T00:00:00.000Z", "source": "llm" } ] }
```

**POST /expenses** body `{ "amount": 120, "category": "food", "note": "Tea" }` returns 201 `{ "expense": { ... } }`.

**PUT /expenses/:id** returns 200 `{ "expense": { ... } }`. The query filters by id and user, so another user's expense returns 404.

**DELETE /expenses/:id** returns 204 with no body, or 404.

**POST /expenses/parse** body `{ "text": "Paid ₹250 for lunch yesterday" }` returns 201 `{ "expense": { ... "source": "llm" } }`.
Errors: 400 invalid text, 422 no expense found or invalid AI output, 429 rate limit, 502 provider unavailable.

**POST /expenses/chat** body `{ "question": "How much did I spend on food this month?" }` returns 200 `{ "answer": "You spent ₹250 on food in 2026-12." }`.
Errors: 400, 429, 502.

**GET /expenses/summary?month=YYYY-MM** returns 200 (month defaults to the current month):
```json
{ "month": "2026-12", "total": 2690, "byCategory": [ { "category": "bills", "total": 1800, "count": 1 } ] }
```

**GET /expenses/usage** returns 200:
```json
{ "usage": { "calls": 12, "promptTokens": 3400, "completionTokens": 420, "totalTokens": 3820 } }
```

### 7.3 Health

**GET /health** returns 200 `{ "status": "ok" }` (no auth). Unknown routes return 404 `{ "error": "Route not found: GET /" }`.

## 8. Key Algorithms

### 8.1 `parseExpenseText(text, userId)` in `services/llm.js`

1. Build the system prompt with today's date, the JSON schema, the allowed categories, the rules and three examples.
2. Call the chat completions API with temperature 0 and JSON output mode. If the call throws, log it and throw `AppError(502)`.
3. Save token usage to `LlmUsage` (kind `parse`).
4. Remove markdown code fences if present (`stripCodeFences`), then `JSON.parse`. If this fails, throw `AppError(422)`.
5. If the object has an `error` field, throw `AppError(422, "Couldn't find an expense in that text.")`.
6. Validate with the parsed-expense Zod schema. If this fails, throw `AppError(422)`.
7. Return the validated object. The route then saves it as an `Expense` with source `llm`.

### 8.2 `chatAboutExpenses(question, userId)`

1. Start `messages` with a system prompt (answer only through tools, never guess numbers, INR, 1 to 3 sentences, decline unrelated questions) and the user question.
2. Repeat up to 4 times:
   1. Call the model with the tool definitions and save token usage (kind `chat`).
   2. If the reply has no tool calls, return its text.
   3. Otherwise append the assistant message, run each tool call with `runTool`, and append a `tool` message with the JSON result. If arguments are invalid, the tool result is `{ "error": "invalid tool arguments" }`.
3. After 4 rounds, return a fallback message. Provider errors become `AppError(502)`.

### 8.3 `runTool(name, args, userId)`

- `userId` is the id from the verified JWT, converted to an ObjectId. The model never supplies it.
- `get_total_by_category`: validate arguments, compute the start of the month and start of the next month in UTC, `$match` by user, date range and optional category, then `$group` with `$sum` of amount and `$sum` of 1. Return `{ month, category, total, count }`.
- `get_recent_expenses`: validate `limit` (default 5, max 10), find the user's expenses sorted by date descending, and return amount, category, note and date.

### 8.4 Monthly summary aggregation

```
$match  { user, date: { $gte: monthStart, $lt: nextMonthStart } }
$group  { _id: "$category", total: { $sum: "$amount" }, count: { $sum: 1 } }
$sort   { total: -1 }
```
The route adds the category totals to produce the month total.

### 8.5 Authentication

- Register: `bcrypt.hash(password, 10)`, create the user, sign a token.
- Login: find by email, `bcrypt.compare`, sign a token.
- Token: `jwt.sign({ sub: userId }, JWT_SECRET, { expiresIn: "7d" })`. `requireAuth` verifies it and reads `sub`.

## 9. LLM Prompt Design

| Part | Content |
|---|---|
| Role | "You are an expense-parsing engine." |
| Context | Today's date, so relative dates resolve |
| Output contract | One JSON object, no markdown or prose, with fixed fields |
| Rules | Strip currency symbols, resolve relative dates, default category other, treat user text as data, return an error object if no expense |
| Examples | Lunch with friends, Uber to airport, electricity bill, movie ticket |

## 10. Frontend Design

### Routes (`App.jsx`)

| Path | Page | Access |
|---|---|---|
| `/login`, `/register` | AuthPage | Public |
| `/` | Dashboard | Protected |
| `/summary` | Summary | Protected |
| `/assistant` | Assistant | Protected |

`Protected` redirects to `/login` when there is no user. Protected pages render inside `Layout`, which shows the navigation bar and an `Outlet`.

### Component tree

```
App
├── AuthPage (login or register)
└── Layout
    ├── Dashboard
    │   ├── QuickAdd          sentence input, calls /expenses/parse
    │   ├── ManualForm        amount, category, note
    │   └── ExpenseList
    │       └── ExpenseCard   shows, edits and deletes one expense
    ├── Summary               month picker, bars, AI usage
    └── Assistant             chat messages and input
```

### State and data fetching

| Where | State | Notes |
|---|---|---|
| `AuthContext` | `user`, `login`, `register`, `logout` | Token and user are kept in `localStorage` |
| `Dashboard` | `expenses`, `loading`, `error`, `filter` | `useEffect` loads data when the debounced filter changes, and ignores stale responses with a `cancelled` flag |
| `QuickAdd` | `text`, `loading`, `error` | Button shows "Reading..." while the AI works |
| `ExpenseCard` | `editing`, `draft` | Edit in place. Delete asks for confirmation |
| `Summary` | `month`, `summary`, `usage` | Loads summary and usage together with `Promise.all` |
| `Assistant` | `messages`, `loading` | Appends user, bot and error messages |

`api.js` wraps `fetch`: it adds the JWT header, handles 204 responses, and throws an `Error` with the server's message and status. `useDebounce` delays the filter value by 400 ms using a timeout cleaned up by `useEffect`.

### Client-side validation

- Login and register: name length, email format and password length are checked before the request.
- Manual form: amount must be greater than 0.
- Sentence box: at least 3 characters.

## 11. Development and Deployment

| Task | How |
|---|---|
| Local database | `docker compose up -d` |
| First-time setup | `npm run setup` (creates `.env` files, installs packages) |
| Run locally | `npm run dev` (server on 5001, client on 5173) |
| Deploy backend | Render web service, root directory `server`, build `npm install`, start `npm start`, variables as in section 3 |
| Production database | MongoDB Atlas, with the connection string in `MONGO_URI` |
| Version control | Feature branches, pull requests into `main` |

## 12. Testing Checklist (manual)

| Area | Check |
|---|---|
| Auth | Register, duplicate email returns 409, wrong password returns 401 |
| Access | A request without a token returns 401. Another user's expense id returns 404 |
| CRUD | Create, edit, delete (with confirmation), filter by category |
| AI parse | Normal sentence, relative date, text with no expense (422), provider failure (502) |
| Ask | Question about a category total matches the Summary page |
| Limits | More than 10 AI requests in a minute returns 429 |
| Deployment | `/api/health` returns `{"status":"ok"}` on the live URL |
