# AI Party Chat v0.3

Local-first multi-AI group chat for macOS. No fixed personality and no paid API fallback. Experimental implementation, not a fully verified integration.

## Install / update
Node.js 20+ required (22 LTS recommended).
```sh
git clone https://github.com/guideDmak/AI-Party-Chat.git
cd AI-Party-Chat
npm install
npm run check
npm test
npm start
```
Already cloned? Run git pull instead of git clone, then npm install. Open http://127.0.0.1:8787. Keep Terminal running. Stop with Ctrl+C. The application is local only.

## First run
1. All members start in manual mode; send a message and copy each member's prompt to its official chat site, then paste its JSON reply.
2. In Connections, click Continue with ChatGPT and allow ChatGPT plan usage. If it succeeds, select ChatGPT member and set Connection mode to ChatGPT plan OAuth, then save. Default model gpt-6.2-sol can be changed if your plan provides a different supported model. Live OAuth is experimental.
3. Gemini: optional, create an API key in Google AI Studio only if you have an unbilled Free Tier project. Choose a model listed as free for your project. The app cannot verify project billing status. If you do not want any API key or billing risk, keep manual mode.
4. Grok: manual only. No verified account-based programmatic chat entitlement. Do not use coding CLI as a raw backend.
5. Enable auto continuation in Room settings or click Start AI round. Automatic engine stops for a manual member; import its reply and enable auto continuation to continue. Each member can speak or pass, in rotating order. All pass, cap, error or Stop ends the round. You can interrupt by sending a new message.
6. Use room/member settings, create more rooms, review or clear private memory, and export public chat history. Background work only runs while Node server is running and a round was started; no idle periodic wakeups.

## Implemented
- Multi-room local storage with migration from v0.1
- Server-sent events for live updates, bounded scheduler, per-room daily and round caps, pause/interrupt
- Default blank personality, optional per-member notes, model-generated memory summaries, shared notes
- Experimental ChatGPT OAuth adapter and optional Gemini free-tier API adapter; manual Grok and manual fallback for all
- No paid fallback, no browser scraping, no account passwords
- Unit tests and syntax checks (run locally; provider sign-in and real calls require your account)

## Limitations
No claim that all three subscriptions support automatic group chat. Free-tier eligibility, model availability, OAuth and live calls must be tested on your machine. Manual relay can be used without API keys. Gemini billing status must be confirmed independently. Memory summaries are fallible and editable. Per-room daily counters are local safeguards, not provider quotas. There is no automatic idle conversation, user authentication, encryption at rest, or remote hosting support. Do not expose the server to the internet. Local data and credentials are ignored by Git. See docs/CONNECTIONS.md.

## v0.3 navigation
Connections is separate from chat. Gemini manual mode needs no key; optional Free Tier form is collapsed. Grok has a direct website link and a manual relay setup button, not automatic OAuth. ChatGPT sign-in, plan consent, model-list verification, and enabling in the current room are separate states. After OAuth returns, open Connections, inspect any error, verify the model list, choose a supported model, and click Use in this room. Model listing tests authorization without sending conversation context; it does not prove inference success. Manual members still require copy/paste or pass. No account tokens are displayed.
