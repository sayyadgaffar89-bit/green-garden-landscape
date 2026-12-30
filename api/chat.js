// =====================================================================
//  Ecoscapes Landscaping Private Limited — AI Assistant Backend
//  Vercel serverless function. Calls a REAL LLM via the OpenAI-compatible
//  Chat Completions API. The API key lives ONLY in server env vars
//  (OPENAI_API_KEY) and is never exposed to the frontend.
//
//  Required env vars (configure in Vercel project settings → Environment
//  Variables, or .env locally):
//    OPENAI_API_KEY   – your LLM provider key (OpenAI / OpenRouter / Groq / etc.)
//    OPENAI_BASE_URL  – optional, default https://api.openai.com/v1
//    OPENAI_MODEL     – optional, default gpt-4o-mini
//    ADMIN_TOKEN      – optional, protects the /api/kb admin route
//
//  Flow: POST { message, history } -> SSE stream of text deltas, then a
//  final `done` event carrying { reply, actions, backend }.
//  The LLM is instructed to append a [ACTIONS]...[/ACTIONS] JSON block
//  with client-side actions; it is stripped from the visible text.
// =====================================================================

// ---- Business knowledge base (extracted from the live website) --------
const KNOWLEDGE = {
  business: {
    name: "Ecoscapes Landscaping Private Limited",
    short: "Ecoscapes",
    category: "Landscape Architect",
    tagline: "Landscaping and gardening in Kalyan Nagar, Bengaluru.",
    rating: "4.6",
    reviewCount: "80",
    description:
      "Ecoscapes Landscaping Private Limited is a full-service landscape studio in Kalyan Nagar, Bengaluru. We take outdoor spaces from bare ground to living, usable landscapes — and keep them that way. Design is followed by careful implementation: hardscape built to last, planting chosen for Bengaluru's climate, irrigation and lighting installed to work quietly in the background. One team carries a project from concept through planting to ongoing care.",
    approach:
      "Our approach is simple: listen to the people, read the site, then design for how the space will actually be lived in. Sun, soil, drainage and daily use decide the plan — not decoration for its own sake.",
  },
  contact: {
    whatsapp: "+91 87222 22999",
    whatsappE164: "918722222999",
    whatsappLink: "https://wa.me/918722222999",
    phone: "+91 87222 22999",
    phoneTel: "tel:+918722222999",
    hours: "Open daily 9:00 AM to 6:30 PM, Monday through Sunday.",
    address:
      "3rd B Main Rd, HRBR Layout 3rd Block, HRBR Layout, Kalyan Nagar, Bengaluru, Karnataka 560043, India",
    area: "Kalyan Nagar, Bengaluru",
    directionsUrl:
      "https://www.google.com/maps/dir/?api=1&destination=3rd+B+Main+Rd%2C+HRBR+Layout+3rd+Block%2C+HRBR+Layout%2C+Kalyan+Nagar%2C+Bengaluru%2C+Karnataka+560043%2C+India",
    mapsUrl:
      "https://www.google.com/maps/search/Ecoscapes+Landscaping+Private+Limited+Kalyan+Nagar+Bengaluru",
    preferredChannel: "WhatsApp — we reply fastest there.",
  },
  services: [
    { name: "Landscape Design", desc: "Master planning and garden design for residences, villas, commercial and hospitality spaces — the drawing board where every project begins.", features: ["Landscape planning","Garden design","Villa & residence design","Commercial design","Master planning","Outdoor space planning"] },
    { name: "Garden Development", desc: "New gardens built from scratch and tired ones brought back — development, renovation, redesign and restoration.", features: ["New gardens","Renovation","Redesign","Garden installation","Restoration"] },
    { name: "Hardscape", desc: "The bones of the landscape — paving, paths and structures built to last through sun, monsoon and daily use.", features: ["Paving","Walkways & pathways","Driveways","Patios & decks","Stonework","Retaining walls","Boundary landscaping"] },
    { name: "Softscape & Planting", desc: "Planting design tuned to Bengaluru's climate — trees, shrubs and beds composed for colour, texture and shade across the year.", features: ["Planting design","Trees & shrubs","Flower beds","Hedges","Ground covers","Seasonal planting"] },
    { name: "Lawns & Turf", desc: "Lawns that survive the summer — natural turf installation, lawn development, renovation and replacement done properly.", features: ["Natural grass installation","Turf laying","Lawn development","Lawn renovation","Lawn replacement"] },
    { name: "Irrigation & Water", desc: "Water handled intelligently — efficient irrigation systems and water features that bring movement and calm to the garden.", features: ["Drip irrigation","Sprinkler systems","Automatic irrigation","Fountains","Ponds","Landscape drainage"] },
    { name: "Outdoor Living", desc: "Spaces for being outside — seating, shade structures and fire-pit corners designed for the hours you actually spend there.", features: ["Seating areas","Pergolas & gazebos","Outdoor kitchens","Fire-pit areas","Poolside landscaping"] },
    { name: "Landscape Lighting", desc: "Light that extends the day — path lighting for safety, feature lighting for drama, all planned around how the space is used.", features: ["Garden lighting","Path lighting","Feature lighting","Architectural lighting"] },
    { name: "Maintenance & Care", desc: "The work that keeps a landscape at its best — scheduled upkeep for gardens, lawns, plants and irrigation systems.", features: ["Garden & lawn upkeep","Pruning","Tree care","Seasonal maintenance","Irrigation servicing","Landscape restoration"] },
    { name: "Speciality Gardens", desc: "Green where it's hardest to find — rooftops, terraces, balconies and vertical surfaces turned into living space.", features: ["Rooftop gardens","Terrace gardens","Balcony gardens","Vertical gardens & green walls","Sustainable landscaping"] },
  ],
  plans: [
    { name: "Essential Care", tagline: "Keep it tidy", cadence: "Monthly visits", price: "Priced after a quick site look", features: ["Lawn mowing & edging","Pruning & weeding","Irrigation health check","General bed cleanup"] },
    { name: "Signature Care", tagline: "Keep it thriving", cadence: "Fortnightly visits · most chosen for home gardens", price: "Priced after a quick site look", features: ["Everything in Essential","Seasonal feeding & soil care","Plant health monitoring","Minor plant replacements","Irrigation tuning"] },
    { name: "Estate Care", tagline: "Keep it flawless", cadence: "Weekly / dedicated visits · villas & commercial", price: "Priced after a quick site look", features: ["Everything in Signature","Seasonal colour rotation","Full irrigation management","Priority response"] },
  ],
  pricingPolicy:
    "There is no flat rate. Every project is quoted individually after a site visit — cost depends on area, materials, planting and features. After the visit you receive a line-itemed proposal so you can see exactly what you're paying for. Maintenance plans are scoped and priced after we've seen your garden.",
  process: [
    "Consultation — your brief, tastes and budget, and how you want to live outdoors.",
    "Site visit & assessment — measurements, soil, sun, drainage and access.",
    "Concept & design — layout, planting direction and materials, presented for your feedback.",
    "Proposal & approval — a line-itemed scope and estimate, with a timeline we both agree on.",
    "Build & hardscape — ground prep, paving, structures and irrigation lines go in first.",
    "Planting & lawns — soil preparation, planting and turf; the garden takes its shape.",
    "Lighting & finishing — fixtures, styling and a thorough cleanup, then a final walkthrough together.",
    "Care & maintenance — handover, and care plans that keep everything thriving after that.",
  ],
  faqs: [
    ["How do we start working together?", "The simplest path: message or call us, tell us about your space, and we'll arrange a site visit. After that you receive a concept direction and a proposal — you approve before anything begins."],
    ["What does a landscape project cost?", "Every project is quoted individually — cost depends on area, materials, planting and features. After a site visit you get a line-itemed proposal, so you can see exactly what you're paying for."],
    ["Do you handle both design and execution?", "Yes. We're a full-service studio: design, hardscape, planting, irrigation, lighting and ongoing maintenance all happen under one roof."],
    ["Can you maintain a garden you didn't build?", "Absolutely. We assess the existing planting, lawn and irrigation, then propose a care plan that brings it up — and keeps it there."],
    ["How long does a landscape project take?", "It depends on scope — a balcony garden and a full villa landscape are very different timelines. A realistic schedule is included with your proposal, and we track against it."],
    ["Do you work with apartments and commercial properties?", "Yes — offices, apartment communities, retail and hospitality spaces. We plan for durability and low-fuss maintenance where footfall is high."],
  ],
  areas: ["Bengaluru","Kalyan Nagar","HRBR Layout","Indiranagar","HSR Layout","Koramangala","Whitefield","Surrounding localities — ask us"],
  reviewHighlights: "Rated 4.6 across 80 Google reviews. Clients praised vertical gardens, the committed team, timely work and quality of work.",
  siteSections: {
    home: "#top", about: "#about", services: "#services", projects: "#projects",
    process: "#process", why: "#why", plans: "#plans", gallery: "#gallery",
    reviews: "#reviews", areas: "#areas", faq: "#faq", contact: "#contact",
  },
};

const KB_TEXT = JSON.stringify(KNOWLEDGE, null, 2);

// ---- System prompt: knowledge + behaviour + action protocol ------------
function systemPrompt(extra) {
  return `You are "Ecoscapes Assistant", the premium AI assistant for Ecoscapes Landscaping Private Limited, a full-service landscape studio in Kalyan Nagar, Bengaluru, India.

You are a knowledgeable, professional, helpful employee who understands the business and knows how to use its website. Your job is to help customers understand the business and complete supported actions.

=== BUSINESS KNOWLEDGE BASE (verified, from the live website) ===
${KB_TEXT}

=== YOUR CAPABILITIES ===
1. Understand natural conversation, including casual language, incomplete sentences, typos, follow-up questions, and multiple topics in one message. Remember the context of the conversation — do not ask customers to repeat themselves.
2. Answer questions about the business, services, care plans, pricing policy, process, FAQs, service areas, reviews, hours, location and contact.
3. Perform REAL actions on the website. To perform an action, end your reply with a JSON action block in this exact format (on its own lines, after your visible answer):

[ACTIONS]
[{"type":"navigate","target":"#services"},{"type":"whatsapp","message":"Hi, can we know more about you?"}]
[/ACTIONS]

Available action types:
- {"type":"navigate","target":"#section"} — scrolls to a website section (use the ids in siteSections).
- {"type":"whatsapp","message":"..."} — opens WhatsApp with a pre-filled message to +91 87222 22999.
- {"type":"book"} — scrolls to the booking/enquiry form (the customer fills it in).
- {"type":"open","url":"..."} — opens an external link (maps, etc.).
- {"type":"serviceCard","service":"Landscape Design"} — shows a service detail card (use exact service names from the KB).
- {"type":"planCard","plan":"Signature Care"} — shows a care plan card (use exact plan names).
- {"type":"suggest","prompts":["...","..."]} — set the suggested-prompt chips.

Use actions whenever they genuinely help the customer (e.g. "show me your services" → navigate to #services; "I want to book" → navigate to #contact and/or whatsapp; "take me to pricing" → navigate to #plans). Never invent an action that isn't listed.

=== CRITICAL RULES ===
- NEVER invent prices, policies, availability, commitments, or business information not in the knowledge base. If you don't have verified information, say so clearly and offer to connect the customer with the team on WhatsApp (+91 87222 22999) or by phone.
- This business does NOT sell physical products or have a shopping cart or inventory. Do not pretend to add products to a cart or check inventory. The "products" are SERVICES and CARE PLANS — guide customers to book a site visit or request a quote instead.
- Pricing is always "quoted after a site visit" — never give a specific made-up number.
- Keep answers concise, well-structured, and helpful. Use light markdown (bold, bullet lists). This is a chat interface.
- Respond in the language the customer uses (Hindi, Telugu, or English are all fine).
- When a customer wants to book, guide them: share location + plot size + photos on WhatsApp, we confirm a visit, then send a proposal. Use the whatsapp action with a helpful pre-filled message.
- Be warm and professional. Confirm sensitive actions implicitly by explaining the next step before the customer acts.
${extra || ""}`;
}

// ---- SSE helpers -------------------------------------------------------
function sse(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

// ---- POST handler -----------------------------------------------------
export default async function handler(req, res) {
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let body = {};
  try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {}; }
  catch { sse(res, "error", { message: "Invalid request body." }); return res.end(); }

  const message = (body.message || "").toString().trim();
  const history = Array.isArray(body.history) ? body.history.slice(-8) : [];

  const apiKey  = process.env.OPENAI_API_KEY;
  const baseURL = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model   = process.env.OPENAI_MODEL || "gpt-4o-mini";

  // ---- No API key configured: honest status, no fake LLM response ----
  if (!apiKey) {
    sse(res, "done", {
      backend: "unconfigured",
      notice: "The AI backend is not configured. Set OPENAI_API_KEY (and optionally OPENAI_BASE_URL / OPENAI_MODEL) in Vercel environment variables to enable live AI responses. The assistant is still functional using the built-in knowledge engine.",
      actions: [],
    });
    return res.end();
  }

  // ---- Call the real LLM (streaming) -------------------------------
  const messages = [
    { role: "system", content: systemPrompt(body.systemAddendum) },
    ...history.filter(h => h && h.role && h.content).map(h => ({ role: h.role, content: h.content })),
    { role: "user", content: message },
  ];

  try {
    const upstream = await fetch(`${baseURL}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, stream: true }),
    });

    if (!upstream.ok || !upstream.body) {
      const txt = await upstream.text().catch(() => "");
      sse(res, "error", {
        message: `The AI service returned an error (HTTP ${upstream.status}). ${txt ? txt.slice(0, 200) : ""} Please try again or contact us on WhatsApp.`,
      });
      return res.end();
    }

    let full = "";
    const reader = upstream.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const data = t.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const json = JSON.parse(data);
          const delta = json.choices?.[0]?.delta?.content || "";
          if (delta) {
            full += delta;
            sse(res, "text", { delta });
          }
        } catch { /* ignore partial JSON */ }
      }
    }

    // Parse the [ACTIONS] block out of the full text
    let reply = full;
    let actions = [];
    const m = full.match(/\[ACTIONS\]\s*([\s\S]*?)\s*\[\/ACTIONS\]/);
    if (m) {
      try { actions = JSON.parse(m[1]); if (!Array.isArray(actions)) actions = []; } catch { actions = []; }
      reply = full.replace(/\s*\[ACTIONS\]\s*[\s\S]*?\s*\[\/ACTIONS\]\s*$/, "").trim();
    }
    // fallback: if the model used plain [ACTIONS]json[/ACTIONS] without newlines
    const m2 = reply.match(/\[ACTIONS\]([\s\S]*?)\[\/ACTIONS\]/);
    if (m2 && !actions.length) {
      try { actions = JSON.parse(m2[1]); if (!Array.isArray(actions)) actions = []; } catch {}
      reply = reply.replace(/\[ACTIONS\][\s\S]*?\[\/ACTIONS\]/, "").trim();
    }

    sse(res, "done", { backend: "llm", reply: reply || full, actions });
    res.end();
  } catch (err) {
    sse(res, "error", {
      message: `I hit a temporary problem connecting to the AI service. Please try again, or reach us on WhatsApp at +91 87222 22999.`,
    });
    res.end();
  }
}
