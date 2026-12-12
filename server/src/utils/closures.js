// CLOSURE example: `calls` is private; only the returned function can touch it.
export function makeCounter() {
  let calls = 0;
  return () => ++calls;
}

// Closure-based helper used to build per-user rate-limit keys.
export function keyByUser(prefix) {
  return (req) => `${prefix}:${req.user?.id || req.ip}`;
}
