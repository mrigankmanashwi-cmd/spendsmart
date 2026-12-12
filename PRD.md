# SpendSmart: Product Requirements Document (PRD)

**Author:** Mrigank Manashwi | **Version:** 1.0 | **Date:** 12 December 2026 | **Status:** Implemented (MVP)

Related documents: [HLD.md](HLD.md) (high-level design) and [LLD.md](LLD.md) (low-level design).

## 1. Overview

SpendSmart is a web app that lets people record expenses by typing a normal sentence, such as "Paid ₹250 for lunch with friends yesterday". An LLM converts the sentence into a structured expense (amount, category, note, date), which is validated and saved to a database. Users can then review their expenses, see monthly totals by category, and ask questions about their spending in plain English.

**One-line pitch:** Type what you spent. SpendSmart sorts it out.

## 2. Problem Statement

Tracking expenses is tedious. Most apps ask users to open a form, pick a category, type an amount and choose a date for every purchase. Because of this friction, people stop logging, and their spending data becomes incomplete and useless.

SpendSmart reduces the effort of logging one expense to a single sentence and lets users get answers about their spending without building reports by hand.

## 3. Goals and Non-Goals

### Goals

- Let a user log an expense in under 10 seconds using natural language.
- Always store clean, validated, structured data, even though the input is free text.
- Give users a clear monthly view of where their money goes.
- Let users ask questions about their spending and get answers based on real data, not guesses.
- Keep each user's data private to that user.
- Keep AI usage visible (token counts) and limited (rate limiting) so cost stays under control.

### Non-Goals (v1)

- Bank account or UPI integration and automatic transaction import.
- Multi-currency support (all amounts are in INR).
- Budgets, alerts, recurring expenses and receipts.
- Shared or family accounts.
- Native mobile apps.

## 4. Target Users

| Persona | Description | Main need |
|---|---|---|
| Student or early-career user | Tracks personal spending on a tight budget | Fast logging with no setup |
| Casual tracker | Has tried expense apps and quit because of the effort | Minimal friction |
| Curious spender | Wants to know "how much did I spend on food?" | Quick answers without spreadsheets |

## 5. User Stories

1. As a new user, I can create an account and log in so my expenses are private.
2. As a user, I can type a sentence and have it saved as a structured expense.
3. As a user, I can add an expense manually if I prefer a form or if the AI is unavailable.
4. As a user, I can edit or delete an expense if a record is wrong, with a confirmation before deleting.
5. As a user, I can filter my expenses by category.
6. As a user, I can see my total spending for a chosen month, broken down by category.
7. As a user, I can ask "How much did I spend on food this month?" and get a correct answer.
8. As a user, I can see how many AI calls and tokens my account has used.

## 6. Functional Requirements

### 6.1 Authentication

| ID | Requirement |
|---|---|
| FR-1 | Users register with name, email and a password of at least 6 characters. |
| FR-2 | Passwords are hashed with bcrypt before storage. Plain passwords are never stored. |
| FR-3 | Login returns a signed JWT valid for 7 days. |
| FR-4 | Every expense, summary, usage and AI route requires a valid JWT. |
| FR-5 | Registering an existing email returns a conflict error. Wrong login details return one generic message that does not reveal which part was wrong. |

### 6.2 Expense management

| ID | Requirement |
|---|---|
| FR-6 | Users can create, read, update and delete their own expenses. |
| FR-7 | An expense has: amount (greater than 0), category, note, date and source (manual or AI). |
| FR-8 | Categories are food, travel, shopping, bills, entertainment, health and other. |
| FR-9 | The list can be filtered by category and by month, and is sorted newest first. |
| FR-10 | A user can never read, edit or delete another user's expense. |

### 6.3 AI expense parsing

| ID | Requirement |
|---|---|
| FR-11 | The user submits free text (3 to 300 characters). The backend sends it to the LLM with a system prompt. |
| FR-12 | The system prompt includes today's date so relative dates ("yesterday") resolve correctly. |
| FR-13 | The LLM must reply with a single JSON object. The backend validates it with a schema before saving. |
| FR-14 | Text with no expense returns a clear error. Invalid or unreadable AI output is rejected and never stored. |
| FR-15 | An AI-created expense is saved with source "llm" and shown with an "added by AI" label. |

### 6.4 AI assistant (function calling)

| ID | Requirement |
|---|---|
| FR-16 | The Ask page accepts a question about spending (2 to 300 characters). |
| FR-17 | The LLM answers only by calling backend tools: total by month and category, and recent expenses. |
| FR-18 | The user id used by the tools comes from the verified JWT, never from the model. |
| FR-19 | Tool arguments are validated before the database query runs. |
| FR-20 | Questions unrelated to expenses are politely declined. |

### 6.5 Summary and usage

| ID | Requirement |
|---|---|
| FR-21 | The Summary page shows the month's total and a bar per category, computed with a database aggregation. |
| FR-22 | The page shows total AI calls and prompt, completion and total tokens for the user. |

## 7. Non-Functional Requirements

| Area | Requirement |
|---|---|
| Security | Hashed passwords, JWT auth, input validation, no secrets in source control, request body size limit. |
| Abuse control | AI endpoints limited to 10 requests per minute per user. Login and register limited per IP. |
| Reliability | If the AI provider fails, the user sees a clear message and can add the expense manually. |
| Error handling | A central error handler maps errors to correct HTTP status codes and hides internal details on server errors. |
| Performance | A database index on user and date supports fast list and summary queries. |
| Usability | Loading states while the AI works, inline error messages, responsive layout, visible keyboard focus. |
| Configuration | All secrets and environment-specific values come from environment variables. |
| Observability | Every request is logged with method, path, status and duration. AI token usage is stored per call. |

## 8. Success Metrics

| Metric | Target |
|---|---|
| AI parse success rate (valid expense saved) | 90 percent or more of well-formed sentences |
| Time to log an expense with AI | Under 10 seconds |
| Correct answers on spending questions | Matches the database total in all test cases |
| Unauthorized data access | Zero cases |
| AI cost visibility | Token usage recorded for 100 percent of calls |

## 9. Risks and Mitigations

| Risk | Mitigation |
|---|---|
| LLM returns wrong or malformed data | Strict schema validation, fixed categories, manual add as a fallback. |
| Provider retires a model (this happened during development) | Model name is an environment variable. The 502 error message directs users to manual entry. |
| Abuse or high AI cost | Per-user rate limits and token monitoring. |
| Prompt injection through user text | Text treated as data, output validated, read-only tools, user id fixed server-side. |
| Free-tier hosting sleeps after inactivity | Warm up the service before demos. Acceptable for an MVP. |
| Leaked API key | Keys live only in environment variables. Rotate any key that has been exposed. |

## 10. Technology Stack

| Layer | Choice |
|---|---|
| Frontend | React 18, Vite, React Router |
| Backend | Node.js, Express |
| Database | MongoDB with Mongoose |
| Auth and security | JWT, bcryptjs, Zod, express-rate-limit, CORS |
| AI | OpenAI SDK against Google Gemini's OpenAI-compatible endpoint |
| Tooling | Docker Compose (local database), Git and GitHub with pull requests |
| Hosting | Render (backend), MongoDB Atlas (database) |

## 11. Release Status

| Milestone | Status |
|---|---|
| Backend API with auth, CRUD and middleware | Done |
| AI parsing with validation and token logging | Done |
| AI assistant with function calling | Done |
| React frontend (login, expenses, summary, ask) | Done |
| Git workflow with merged pull requests | Done |
| Backend deployed on Render with Atlas | Done |
| Frontend deployment | Not done (optional) |

## 12. Future Scope

- Deploy the frontend (for example on Vercel) so the full app is public.
- Budgets per category with alerts.
- Recurring expenses and monthly reports.
- CSV export and receipt upload.
- Streaming AI answers in the Ask page.
- Automated tests, including API integration tests.
- Caching for summary queries.

## 13. Open Questions

- Should the AI show a preview for confirmation before saving, instead of saving directly?
- Should a failed AI parse offer to pre-fill the manual form?
- What is the acceptable monthly AI usage per free user?
