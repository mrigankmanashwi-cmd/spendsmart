import dotenv from "dotenv";
dotenv.config();

// Environment variables & secrets: nothing sensitive is hard-coded anywhere.
const required = ["MONGO_URI", "JWT_SECRET", "LLM_API_KEY"];
for (const key of required) {
  if (!process.env[key]) {
    console.error(`Missing required env var: ${key} (see .env.example)`);
    process.exit(1);
  }
}

export const config = {
  port: process.env.PORT || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  llm: {
    apiKey: process.env.LLM_API_KEY,
    baseURL: process.env.LLM_BASE_URL || "https://generativelanguage.googleapis.com/v1beta/openai/",
    model: process.env.LLM_MODEL || "gemini-2.0-flash",
  },
};
