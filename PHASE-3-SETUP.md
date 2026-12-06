# FluentBuddy AI 2.0 — Phase 3

Phase 3 connects the speaking practice UI to a real AI model through a secure server-side proxy. The browser never receives the provider API key.

## What changed
- AI chat requests use the backend URL saved in Profile.
- Recent messages are sent as conversation context (up to 20 turns).
- The server adds FluentBuddy's teaching instructions, learner level and explanation-language preference.
- Replies can gently correct grammar, provide examples when the learner is confused, and explain in Hindi/Hinglish.
- The local guided-response mode still works when no backend URL is configured.

## Secure backend setup (Cloudflare Workers)

This repository includes `worker.js` and `wrangler.toml`. The Worker expects an AI provider with an OpenAI-compatible Chat Completions API.

1. Create a Cloudflare account and install Node.js on your computer.
2. In `wrangler.toml`, set `APP_ORIGIN` to the exact website origin hosting FluentBuddy (scheme + hostname only, no path). For GitHub Pages, this is commonly `https://YOUR-USERNAME.github.io`.
3. The starter configuration is set up for Google's Gemini OpenAI-compatible Chat Completions endpoint and `gemini-3.7-flash`. Check Google AI Studio for current model availability and your account's free-tier quota before using it. If you choose another OpenAI-compatible provider, update `AI_BASE_URL` and `AI_MODEL` in `wrangler.toml`.
4. From this project folder, run:
   ```bash
   npm install --save-dev wrangler
   npx wrangler login
   npx wrangler secret put AI_API_KEY
   npx wrangler deploy
   ```
   Paste your provider API key only into the secret prompt. Never put it in `index.html`, GitHub, or the app's Profile field.
5. Copy the deployed Worker URL. In FluentBuddy, open Profile → Secure AI backend URL, paste the Worker base URL (for example, `https://your-worker.workers.dev`), and save.
6. Open Practice and send a message. The status should show that an AI response was connected. The optional health endpoint is `https://YOUR-WORKER-URL/api/health`.

## Important security and cost notes
- Keep `AI_API_KEY` as a Worker Secret. If it was ever committed to a public repository, revoke it and create a new one.
- The Worker only accepts requests from the exact `APP_ORIGIN`.
- Before sharing the app publicly, enable rate limiting/abuse controls in Cloudflare and set spending or usage alerts with the AI provider. Gemini's free tier currently offers free input/output tokens for eligible models, but quotas and model access are limited and can change. Google states that content on the free tier may be used to improve its products, so do not enter passwords, private documents, or sensitive personal information. This setup does not guarantee unlimited free AI.
- Do not deploy with placeholder values in `wrangler.toml`.
- The PWA's static files can be hosted separately; the Worker is the protected AI backend.

## Local / offline behavior
Without a configured backend, the app continues using the built-in guided examples. This is not generative AI. Microphone input and speech playback remain browser/device capabilities and depend on browser support.
