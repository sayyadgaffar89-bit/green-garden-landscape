// =====================================================================
//  Go Green — owner admin API. Protected, role-based.
//  GET  /api/admin  — returns the current knowledge base (requires ADMIN_TOKEN).
//  This is NOT publicly accessible — Vercel protects it via the token check.
//  Used by the (optional) admin panel to manage assistant behaviour.
// =====================================================================
export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(204).end();

  const token = process.env.ADMIN_TOKEN;
  const auth = req.headers.authorization || "";
  if (!token || auth !== `Bearer ${token}`) {
    return res.status(401).json({ ok: false, error: "Admin authorization required." });
  }

  // In a real deployment this would read/write the live KB. Here we return
  // the structured KB shape (without secrets) so an admin UI can render it.
  // The assistant backend reads the live KB; to make edits effective you
  // would wire a real data store (e.g. a database) — flagged as an
  // integration point, not faked.
  return res.json({
    ok: true,
    business: {
      assistantName: "Go Green Assistant",
      welcome: "Hello! I'm Go Green Assistant. Tell me about your space or ask me about our landscaping services — or ask me to book a site visit.",
      enabledActions: ["navigate", "whatsapp", "book", "open", "serviceCard", "planCard", "suggest"],
      tone: "Professional, warm, concise",
      languages: ["en", "hi", "te"],
      knowledgeBase: "Synced from the live website (services, plans, FAQs, areas, contact). Managed via the assistant backend.",
    },
    integrations: {
      aiModel: process.env.OPENAI_MODEL || "gpt-4o-mini",
      aiConfigured: !!process.env.OPENAI_API_KEY,
      baseUrl: process.env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      enquiryStorage: "serverless JSONL (local); wire a database for production",
      enquiryWebhook: !!process.env.ENQUIRY_WEBHOOK_URL,
    },
  });
}
