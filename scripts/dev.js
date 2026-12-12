// Starts server and client together: npm run dev
import { spawn } from "child_process";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const run = (dir, label) => {
  const p = spawn("npm", ["run", "dev"], { cwd: path.join(root, dir), shell: true });
  const pipe = (s, out) => s.on("data", (d) => String(d).split("\n").filter(Boolean).forEach((l) => out.write(`[${label}] ${l}\n`)));
  pipe(p.stdout, process.stdout);
  pipe(p.stderr, process.stderr);
  return p;
};
const procs = [run("server", "server"), run("client", "client")];
process.on("SIGINT", () => { procs.forEach((p) => p.kill()); process.exit(); });
