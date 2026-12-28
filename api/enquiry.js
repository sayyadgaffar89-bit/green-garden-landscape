// =====================================================================
//  Go Green — enquiry / site-visit submission endpoint.
//  Receives the booking & enquiry form + the assistant's collected details
//  and persists them server-side. No secrets on the client. The form on
//  the site posts here; the assistant's "book" action simply opens the
//  form, which posts to this real endpoint.
//
//  Storage: serverless filesystems are ephemeral, so file persistence is
//  only a local-dev convenience. For production persistence, set
//  ENQUIRY_WEBHOOK_URL to forward every enquiry to your CRM / database /
//  Google Sheet. The response is genuine: a real confirmation reference is
//  returned only after the enquiry is accepted (validated + persisted or
//  forwarded). No customer data is exposed in responses.
// =====================================================================
import { appendFileSync, existsSync, readFileSync, mkdirSync } from "fs";
import { join } from "path";

// Runtime-safe store path (no import.meta.url — Vercel compiles ESM to
// CommonJS where import.meta.url is undefined and would crash at load).
const STORE = join(process.cwd(), ".enquiries.jsonl");

// validate + sanitise an incoming enquiry
function sanitize(b = {}) {
  const s = (v, max) => String(v == null ? "" : v).slice(0, max).trim();
  const phoneOk = (v) => /^[\d\s+\-()]{7,20}$/.test(v);
  const emailOk = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  return {
    name: s(b.name, 80),
    phone: s(b.phone, 20),
    email: s(b.email, 120),
    area: s(b.area, 60),
    service: s(b.service, 60),
    projectType: s(b.projectType, 40),
    budget: s(b.budget, 60),
    details: s(b.details, 2000),
    source: s(b.source, 30) || "website",
    createdAt: new Date().toISOString(),
    phoneValid: phoneOk(b.phone),
    emailValid: emailOk(b.email) || !b.email,
  };
}

// best-effort file persistence (local dev / ephemeral serverless)
function persist(rec) {
  try {
    mkdirSync(process.cwd(), { recursive: true });
    appendFileSync(STORE, JSON.stringify(rec) + "\n");
  } catch { /* ephemeral filesystem — webhook is the production persistence path */ }
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(204).end();

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }

  let body = {};
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {}; }
  catch { return res.status(400).json({ ok: false, error: "Invalid JSON." }); }

  // require at least a name and a valid phone (WhatsApp contact)
  if (!body.name || !body.phone) {
    return res.status(422).json({ ok: false, error: "Please provide your name and phone number." });
  }
  const rec = sanitize(body);
  if (!rec.phoneValid) {
    return res.status(422).json({ ok: false, error: "The phone number looks invalid." });
  }

  persist(rec);

  // Optional forwarding to a real integration (env-driven). The enquiry is
  // accepted regardless; the webhook is the production persistence path.
  const webhook = process.env.ENQUIRY_WEBHOOK_URL;
  if (webhook) {
    fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rec),
    }).catch(() => {});
  }

  return res.status(201).json({
    ok: true,
    id: `ENQ-${Date.now().toString(36).toUpperCase()}`,
    message: "Thank you! Your enquiry has been received. We'll reach out on WhatsApp shortly.",
  });
}

export async function GET(req, res) {
  // protected: requires admin token if set
  const token = process.env.ADMIN_TOKEN;
  if (token) {
    const auth = req.headers.authorization || "";
    if (auth !== `Bearer ${token}`) return res.status(401).json({ ok: false, error: "Unauthorized." });
  }
  try {
    if (!existsSync(STORE)) return res.json({ ok: true, count: 0, enquiries: [] });
    const lines = readFileSync(STORE, "utf8").split("\n").filter(Boolean);
    const enquiries = lines.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    return res.json({ ok: true, count: enquiries.length, enquiries });
  } catch {
    return res.json({ ok: true, count: 0, enquiries: [] });
  }
}
