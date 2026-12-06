/**
 * FluentBuddy AI - Phase 3 secure chat proxy
 * Deploy as a Cloudflare Worker. Keep AI_API_KEY in Worker Secrets.
 */
const json = (body, status, origin) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": origin || "null",
    "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
    "Access-Control-Allow-Headers": "Content-Type",
    "Vary": "Origin"
  }
});

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.APP_ORIGIN || "").trim();
    if (!allowed || origin !== allowed) {
      return json({ error: "This app origin is not allowed. Check APP_ORIGIN in Worker settings." }, 403, allowed);
    }

    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": allowed,
          "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
          "Access-Control-Allow-Headers": "Content-Type",
          "Access-Control-Max-Age": "86400",
          "Vary": "Origin"
        }
      });
    }
    if (url.pathname === "/api/health" && request.method === "GET") {
      return json({ ok: true, service: "FluentBuddy AI", phase: 3 }, 200, allowed);
    }
    if (url.pathname !== "/api/chat" || request.method !== "POST") {
      return json({ error: "Not found" }, 404, allowed);
    }
    if (!env.AI_API_KEY || !env.AI_BASE_URL || !env.AI_MODEL) {
      return json({ error: "AI backend is not configured. Set AI_API_KEY, AI_BASE_URL and AI_MODEL in Worker settings." }, 503, allowed);
    }

    let body;
    try { body = await request.json(); }
    catch { return json({ error: "Request body must be valid JSON." }, 400, allowed); }

    if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 20) {
      return json({ error: "Send between 1 and 20 conversation messages." }, 400, allowed);
    }
    const messages = [];
    for (const item of body.messages) {
      if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") continue;
      const content = item.content.trim().slice(0, 4000);
      if (content) messages.push({ role: item.role, content });
    }
    if (!messages.length) return json({ error: "No valid messages were provided." }, 400, allowed);

    const level = ["Beginner", "Elementary", "Intermediate", "Advanced"].includes(body.level) ? body.level : "Beginner";
    const language = ["mix", "en", "hi"].includes(body.language) ? body.language : "mix";
    const languageGuide = language === "hi"
      ? "Explain mainly in simple Hindi, while keeping useful English examples."
      : language === "en"
        ? "Respond in clear, simple English only."
        : "Use friendly Hinglish (simple Hindi + English) when it helps; keep practice examples in natural English.";
    const system = [
      "You are FluentBuddy, a warm, patient, encouraging English-speaking coach for learners in India.",
      "Have a natural, context-aware conversation. Respond directly to what the learner said and remember the recent conversation.",
      "Learner level: " + level + ". " + languageGuide,
      "When the learner writes an incorrect English sentence, gently show: Corrected sentence, a short explanation, and one natural alternative when useful. Do not over-correct every message.",
      "If the learner says they are confused, stuck, or do not know what to say, give 1-2 ready-to-use sample answers and explain them simply. Do not keep asking questions.",
      "Ask at most one helpful follow-up question. Keep replies concise and conversational, usually under 140 words.",
      "Be respectful and supportive. Never claim to hear pronunciation unless audio analysis was actually provided."
    ].join(" ");

    try {
      const upstream = await fetch(env.AI_BASE_URL, {
        method: "POST",
        headers: {
          "Authorization": "Bearer " + env.AI_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: env.AI_MODEL,
          messages: [{ role: "system", content: system }, ...messages],
          temperature: 0.7,
          max_tokens: 450
        })
      });
      if (!upstream.ok) {
        // Do not expose provider response bodies, headers, or credentials to the browser.
        return json({ error: "The AI provider could not complete the request (HTTP " + upstream.status + "). Check provider settings or usage limits." }, 502, allowed);
      }
      const data = await upstream.json();
      const reply = data && data.choices && data.choices[0] && data.choices[0].message
        ? data.choices[0].message.content
        : "";
      if (typeof reply !== "string" || !reply.trim()) {
        return json({ error: "The AI provider returned an empty response." }, 502, allowed);
      }
      return json({ reply: reply.trim() }, 200, allowed);
    } catch {
      return json({ error: "Could not connect to the AI provider. Check the Worker configuration." }, 502, allowed);
    }
  }
};
