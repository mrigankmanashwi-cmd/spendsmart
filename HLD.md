# SpendSmart: High-Level Design (HLD)

**Author:** Mrigank Manashwi | **Version:** 1.0 | **Date:** 12 December 2026

Related documents: [PRD.md](PRD.md) (what and why) and [LLD.md](LLD.md) (detailed design).

## 1. Purpose

This document describes the overall structure of SpendSmart: its main components, how they talk to each other, where data lives, how it is deployed, and the key design decisions. Code-level details are in the LLD.

## 2. System Context

SpendSmart has one type of user (a person tracking their own spending) and depends on one external service (an LLM provider).

```mermaid
flowchart LR
    U[User in browser] --> FE[React frontend]
    FE -->|REST over HTTPS and JWT| BE[Express backend API]
    BE --> DB[(MongoDB)]
    BE -->|chat completions API| LLM[LLM provider: Google Gemini]
```

## 3. Main Components

| Component | Technology | Responsibility |
|---|---|---|
| Frontend (SPA) | React 18, Vite, React Router | Pages, forms, calls the API, shows loading and error states. |
| Backend API | Node.js, Express | Authentication, validation, business rules, REST endpoints, LLM orchestration. |
| Database | MongoDB with Mongoose | Stores users, expenses and AI usage records. |
| LLM provider | Gemini through an OpenAI-compatible API | Turns text into structured expenses and answers questions using tool calls. |
| Hosting | Render and MongoDB Atlas | Runs the deployed backend and the production database. |

The frontend never talks to the database or to the LLM directly. All access goes through the backend, which keeps secrets and permission checks in one trusted place.

## 4. Architecture Style

- **Three-tier web architecture:** presentation (React), application (Express), data (MongoDB).
- **REST API:** resources are nouns (`/api/expenses`), methods are verbs, and HTTP status codes carry the result.
- **Stateless backend:** no server-side sessions. Each request carries a JWT, so the backend can be restarted or scaled without losing login state.
- **Layered backend:** routes handle HTTP, middleware handles cross-cutting concerns, services handle LLM logic, models handle data.

## 5. Backend Layers

```mermaid
flowchart TB
    R[Incoming request] --> M1[logger]
    M1 --> M2[CORS and JSON body parser]
    M2 --> RT[Router]
    RT --> A[requireAuth: verify JWT]
    A --> RL[rate limiter: AI routes only]
    RL --> V[validate: Zod schema]
    V --> H[Route handler]
    H --> S[Service: LLM logic]
    H --> MD[Mongoose models]
    S --> MD
    S --> LLM[LLM provider]
    H -. errors .-> EH[central errorHandler]
    EH --> RES[JSON error response]
```

## 6. Key Data Flows

### 6.1 Login

1. The browser sends email and password to `POST /api/auth/login`.
2. The backend finds the user and compares the password with the stored bcrypt hash.
3. On success it signs a JWT (7 days) and returns it. The frontend stores it and sends it with every later request.

### 6.2 Add an expense with AI

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Express API
    participant L as LLM provider
    participant D as MongoDB
    B->>S: POST /api/expenses/parse (text, JWT)
    S->>S: verify JWT, rate limit, validate body
    S->>L: system prompt with today's date, plus user text
    L-->>S: JSON object
    S->>S: parse JSON, validate with schema
    S->>D: save token usage
    S->>D: save expense (source: llm)
    S-->>B: 201 with the expense
```

If the provider fails, the backend returns 502. If the answer is unreadable or invalid, it returns 422, and nothing is saved.

### 6.3 Ask a question (function calling)

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Express API
    participant L as LLM provider
    participant D as MongoDB
    B->>S: POST /api/expenses/chat (question, JWT)
    S->>L: question plus tool definitions
    L-->>S: tool call, for example get_total_by_category
    S->>D: aggregation for the authenticated user only
    D-->>S: total and count
    S->>L: tool result
    L-->>S: final short answer
    S-->>B: 200 with the answer
```

The model chooses which tool to call and with which arguments, but the backend decides which user's data is queried.

## 7. Data Architecture

```mermaid
erDiagram
    USER ||--o{ EXPENSE : owns
    USER ||--o{ LLMUSAGE : generates
    USER {
        string name
        string email
        string passwordHash
    }
    EXPENSE {
        number amount
        string category
        string note
        date date
        string source
    }
    LLMUSAGE {
        string kind
        string model
        number totalTokens
    }
```

- Expenses reference their user by id instead of being embedded, because they grow without limit and are queried on their own.
- A compound index on `(user, date desc)` supports the main list and summary queries.
- Monthly totals are computed with a MongoDB aggregation pipeline rather than in application code.

## 8. Security Design

| Concern | Approach |
|---|---|
| Authentication | JWT signed with a secret from an environment variable. |
| Password storage | bcrypt with salt. Only the hash is stored. |
| Authorization | Every expense query is filtered by the authenticated user's id. Other users' records return 404. |
| Input validation | Zod schemas on request bodies, and on LLM output and tool arguments. |
| Abuse and cost | Per-user rate limit on AI routes, per-IP limit on login and register, token usage recorded. |
| Prompt injection | User text is treated as data, output is schema-validated, tools are read-only, user id is fixed server-side. |
| Secrets | Kept in environment variables. `.env` is git-ignored, and only `.env.example` is committed. |
| Browser access | CORS allows only the configured frontend origin. |

## 9. Error Handling Strategy

Routes throw an `AppError` carrying an HTTP status. A single error-handling middleware turns errors into JSON responses. Server errors (500) are logged in detail but the client only sees a generic message.

| Status | Meaning |
|---|---|
| 400 | Invalid input |
| 401 | Missing or invalid token, or wrong login |
| 404 | Resource or route not found |
| 409 | Email already registered |
| 422 | AI output unreadable or invalid |
| 429 | Rate limit reached |
| 502 | LLM provider unavailable |
| 500 | Unexpected server error |

## 10. Deployment Architecture

```mermaid
flowchart LR
    subgraph Dev[Local development]
        D1[Vite dev server :5173] --> D2[Express :5001]
        D2 --> D3[(MongoDB in Docker)]
    end
    subgraph Prod[Production backend]
        P1[Render web service] --> P2[(MongoDB Atlas)]
    end
    GH[GitHub repository] -->|auto deploy from main| P1
    D2 -.-> LLM[Gemini API]
    P1 -.-> LLM
```

| Environment | Frontend | Backend | Database |
|---|---|---|---|
| Local | Vite dev server on port 5173 | Express on port 5001 | MongoDB in Docker |
| Production | Not deployed in v1 (optional) | Render free web service | MongoDB Atlas free cluster |

Configuration differs per environment only through environment variables (`MONGO_URI`, `JWT_SECRET`, `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `CLIENT_ORIGIN`, `PORT`).

## 11. Key Design Decisions

| Decision | Reason | Trade-off |
|---|---|---|
| Call the LLM from the backend only | Keeps the API key secret and lets the server validate output | Adds a network hop |
| Validate LLM output with a schema | LLM output is untrusted and can be wrong | Some valid-looking answers are rejected |
| JWT instead of server sessions | Stateless and simple to deploy | Tokens cannot be revoked before they expire |
| OpenAI-compatible SDK with a configurable base URL and model | Provider and model can be changed without code changes (a model was retired during development) | Limited to features common across providers |
| MongoDB with referenced documents | Flexible schema, simple aggregation for summaries | No joins, so relations are handled in code |
| Function calling for questions | Answers come from real data, not model guesses | More round trips per question |
| Free-tier hosting | Zero cost for an MVP | The service sleeps after inactivity, so the first request is slow |

## 12. Scalability and Future Evolution

- The backend is stateless, so it can run as several instances behind a load balancer.
- Summary queries can be cached (for example with Redis) if load grows.
- Streaming AI responses and background jobs could be added for longer tasks.
- The frontend can be deployed as a static site on a CDN.
- Automated tests and CI can run on every pull request.
