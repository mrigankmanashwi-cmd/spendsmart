# SpendSmart: AI expense tracker

Type "Paid ₹250 for lunch yesterday" and an LLM turns it into a structured expense saved in MongoDB.

**Stack:** React (Vite) + React Router, Express, MongoDB (Mongoose), OpenAI-compatible LLM API (Gemini by default).

## Quick start (recommended)
```
docker compose up -d      # optional: local MongoDB (needs Docker)
npm run setup             # creates .env files and installs everything
npm run dev               # starts server + client
```
Then open http://localhost:5173.

## Run locally (manual)
1. Start MongoDB (local or a free Atlas cluster).
2. Server:
   ```
   cd server && cp .env.example .env   # fill in MONGO_URI, JWT_SECRET, LLM_API_KEY
   npm install && npm run dev
   ```
3. Client:
   ```
   cd client && cp .env.example .env
   npm install && npm run dev
   ```
4. Open http://localhost:5173, register, and add an expense.

Free LLM key: https://aistudio.google.com/apikey

## API
| Method | Route | Purpose | Success |
|---|---|---|---|
| POST | /api/auth/register | Create account (bcrypt) | 201 |
| POST | /api/auth/login | Get JWT | 200 |
| GET | /api/expenses?month=&category= | List | 200 |
| POST | /api/expenses | Create | 201 |
| PUT | /api/expenses/:id | Update | 200 |
| DELETE | /api/expenses/:id | Delete | 204 |
| POST | /api/expenses/parse | LLM: sentence -> expense | 201 |
| POST | /api/expenses/chat | LLM with tool calling | 200 |
| GET | /api/expenses/summary?month= | Aggregation by category | 200 |
| GET | /api/expenses/usage | Token usage totals | 200 |

Errors: 400 validation, 401 auth, 404 not found, 409 duplicate email, 422 bad LLM output, 429 rate limit, 502 LLM down, 500 server.

## Deploy
- Backend: Render/Railway. Root `server`, start `npm start`, set the env vars from `.env.example`.
- Frontend: Vercel/Netlify. Root `client`, set `VITE_API_URL` to the deployed API, and set `CLIENT_ORIGIN` on the server to the frontend URL.
Live API: https://spendsmart-frrp.onrender.com/api/health