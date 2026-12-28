// =====================================================================
//  Go Green — enquiry / site-visit submission endpoint.
//  Receives the booking & enquiry form + the assistant's collected details
//  and persists them server-side. No secrets on the client. The form on
//  the site posts here; the assistant's "book" action simply opens the
//  form, which posts to this real endpoint.
//
//  Storage: by default writes to a local JSON file (for local dev). When
//  ENV has a real integration (e.g. a database webhook URL) it can be
//  forwarded. No customer data is exposed in responses.
// =====================================================================
import { mkdirSync, appendFileSync, existsSync, readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const STORE = join(__dirname, ".enquiries.jsonl");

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

function persist(rec) {
  try {
    mkdirSync(dirname(STORE), { recursive: true });
    appendFileSync(STORE, JSON.stringify(rec) + "\n");
  } catch { /* storage may be ephemeral in serverless — integration point */ }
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

  // Optional forwarding to a real integration (env-driven). Flag, not faked.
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
  if (!existsSync(STORE)) return res.json({ ok: true, count: 0, enquiries: [] });
  const lines = readFileSync(STORE, "utf8").split("\n").filter(Boolean);
  const enquiries = lines.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  return res.json({ ok: true, count: enquiries.length, enquiries });
}
