import crypto from "node:crypto";

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
}

const same = (given, pw) => {
  if (!pw || !given) return false; // a role without its password configured never matches
  const a = Buffer.from(given), b = Buffer.from(pw);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
const bearer = (req) => { const h = req.headers.get("authorization") || ""; return h.startsWith("Bearer ") ? h.slice(7) : ""; };

// Who is calling: "admin" (APP_PASSWORD: the whole tool) | "folhetos" (FOLHETOS_PASSWORD: only the Folhetos section) | null
export function roleOf(req) {
  const given = bearer(req);
  if (same(given, process.env.APP_PASSWORD)) return "admin";
  if (same(given, process.env.FOLHETOS_PASSWORD)) return "folhetos";
  return null;
}
// full access only (every function except /api checks this, so the Folhetos password opens nothing else)
export function authorized(req) { return roleOf(req) === "admin"; }

// /api routes the Folhetos team may call: the editor, the product search it uses and the SFCC status line
const FOLHETOS_ROUTES = [["GET", /^\/me$/], ["*", /^\/folhetos(\/|$)/], ["GET", /^\/products(\/categories)?$/], ["GET", /^\/sfcc\/status$/]];
export const allowedFor = (role, method, path) =>
  role === "admin" || (role === "folhetos" && FOLHETOS_ROUTES.some(([m, re]) => (m === "*" || m === method) && re.test(path)));

export async function triggerRun(origin, body) {
  const res = await fetch(`${origin}/.netlify/functions/run-background`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.APP_PASSWORD}`, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (res.status !== 202 && !res.ok) throw new Error(`Não foi possível iniciar o run (${res.status})`);
}
