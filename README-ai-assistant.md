# Go Green Landscape & Horticulture — AI Assistant

A premium AI **action agent** embedded in the single-page site. It understands
the whole business, answers intelligently, and **executes real tasks** (site
navigation, booking, enquiry submission, WhatsApp handoff, service/plan cards)
through a real server-side AI backend — not a frontend simulation.

## Architecture

```
index.html (frontend)         api/chat.js          api/enquiry.js        api/admin.js
  · floating launcher      →   · real LLM call      · enquiry POST       · protected owner
  · SSE streaming                · knowledge base     · validation         · KB / status
  · action execution             · [ACTIONS] protocol · persistence       · role-based
  · local fallback engine       · streaming deltas   · webhook forward
```

### `api/chat.js` — AI backend (Vercel serverless)
- Calls a **real LLM** via the OpenAI-compatible Chat Completions API
  (streaming SSE). Key/base URL/model come from **server env vars only**
  (`OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`) — never exposed to
  the browser.
- Embeds a structured **business knowledge base** extracted from the live
  website: 10 service families, 3 care plans, 6 FAQs, 8 process steps,
  service areas, contact/location, reviews.
- Instructs the model to return a `[ACTIONS]...[/ACTIONS]` JSON block of
  real client actions, which the frontend executes. The block is stripped
  from the visible reply.
- **No API key → honest `unconfigured` status** (no fake AI). The frontend
  then uses the local knowledge engine and clearly flags that live AI is
  not configured.

### `api/enquiry.js` — booking / enquiry submission
- Real server-side persistence + validation (name + valid phone required).
- Returns a genuine confirmation reference (`ENQ-…`). The booking form
  **POSTs here first** and only opens WhatsApp after a real `ok:true`
  response — never claims success without backend confirmation.
- Optional `ENQUIRY_WEBHOOK_URL` forwards to a CRM/database.
- `GET` (with `ADMIN_TOKEN`) lists submissions for the owner.

### `api/admin.js` — owner console (protected)
- Role-based: requires `ADMIN_TOKEN` via `Authorization: Bearer …`.
- Not publicly accessible. Returns assistant config + integration status.

### Frontend agent (`index.html`)
- Premium floating launcher (pulse/glow) + chat window (avatar, online
  indicator, welcome, smart suggestion chips, typing/loading/response
  states, markdown, cards, buttons, expand/minimize, mobile near-full-screen).
- **SSE streaming** of AI deltas; executes returned actions:
  `navigate` (scroll + flash a section), `whatsapp` (pre-filled message),
  `book` (scroll to form), `open` (external link), `serviceCard`,
  `planCard`, `suggest`.
- **Local knowledge engine** as a genuine fallback when the AI backend is
  unconfigured/offline — weighted semantic scoring, conversation context,
  follow-up boosts, project-type detection, smart fallback. It is built
  from the same real business data, never fabricated.

## Configure (Vercel → Settings → Environment Variables)

| Var | Required | Purpose |
|-----|----------|---------|
| `OPENAI_API_KEY` | ✅ | LLM API key — enables live AI replies |
| `OPENAI_BASE_URL` | — | Default `https://api.openai.com/v1` (OpenRouter/Groq/Azure) |
| `OPENAI_MODEL` | — | Default `gpt-4o-mini` |
| `ADMIN_TOKEN` | — | Protects `/api/admin` owner route |
| `ENQUIRY_WEBHOOK_URL` | — | Forward enquiries to a CRM/database |

Without `OPENAI_API_KEY`, the assistant still works using the local
knowledge engine and clearly indicates that live AI is not configured.

## Notes
- The site does **not** sell products or have a cart/checkout/payments, so
  product/cart actions are intentionally N/A. The "products" are **services
  and care plans**; the agent guides customers to book a site visit / request
  a quote instead.
- Pricing is always "quoted after a site visit" — the agent never invents a
  number.
- All customer input is treated as untrusted; no passwords/cards are ever
  requested in chat; checkout stays on the trusted form.
