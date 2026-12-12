// One-command setup: node scripts/setup.js  (or: npm run setup)
import fs from "fs";
import path from "path";
import crypto from "crypto";
import readline from "readline";
import { execSync } from "child_process";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
// Line queue so it also works when input is piped (not only typed).
const lines = [];
const waiters = [];
rl.on("line", (l) => (waiters.length ? waiters.shift()(l) : lines.push(l)));
rl.on("close", () => waiters.splice(0).forEach((w) => w("")));
const ask = (q) => {
  process.stdout.write(q);
  return new Promise((res) => (lines.length ? res(lines.shift().trim()) : waiters.push((l) => res(l.trim()))));
};

console.log("\n=== SpendSmart setup ===\n");

const mongo = await ask("MongoDB URI (press Enter for local MongoDB at mongodb://127.0.0.1:27017/spendsmart): ");
const llmKey = await ask("LLM API key (free key: https://aistudio.google.com/apikey): ");
rl.close();

if (!llmKey) console.log("\n(!) No API key entered. The app will start, but AI features won't work until you add it to server/.env\n");

// server/.env
const serverEnv = fs.readFileSync(path.join(root, "server/.env.example"), "utf8")
  .replace(/^MONGO_URI=.*$/m, `MONGO_URI=${mongo || "mongodb://127.0.0.1:27017/spendsmart"}`)
  .replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${crypto.randomBytes(32).toString("hex")}`)
  .replace(/^LLM_API_KEY=.*$/m, `LLM_API_KEY=${llmKey || "missing_key"}`);
fs.writeFileSync(path.join(root, "server/.env"), serverEnv);
console.log("Created server/.env");

// client/.env
fs.copyFileSync(path.join(root, "client/.env.example"), path.join(root, "client/.env"));
console.log("Created client/.env");

for (const dir of ["server", "client"]) {
  console.log(`\nInstalling packages in ${dir}...`);
  execSync("npm install", { cwd: path.join(root, dir), stdio: "inherit" });
}

console.log("\nSetup done. Start the app with:  npm run dev\nThen open http://localhost:5173\n");
