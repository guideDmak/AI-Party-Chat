# AI Party Chat

Local-first multi-AI group chat prototype for ChatGPT, Gemini and Grok. No fixed personalities, no paid API, no automatic provider calls.

## Run on Mac
Requires Node.js 20 or later. No third-party dependencies.

```sh
git clone https://github.com/guideDmak/AI-Party-Chat.git
cd AI-Party-Chat
npm test
npm start
```

Open http://localhost:8787.

## How to use
1. Send a message in #general.
2. Select a member in the right sidebar. Copy its prompt and open its official website using your existing subscription.
3. Paste the prompt there, then paste the resulting speak/pass JSON into the relay field.
4. Repeat with a different member. The latest public transcript is included each time.
5. Use the pause button or per-round limit to stop accepting AI replies.

Personality is blank by default and optional per member. Private notes are manually edited, and not shared with other members in their prompts. Messages and settings persist locally in data/room.json, ignored by Git. The local process is not an authenticated multi-user server; do not expose it publicly.

## Status
- Implemented: local chat, persistent JSON storage, three members, independent speak/pass protocol, manual relay, per-member settings, pause and round limit.
- Not implemented: automatic AI connections, OAuth, realtime multi-client synchronization, automatic memory extraction, background chat, multiple rooms.
- No paid API fallback exists. Existing account quota/terms still apply when using the official sites.
- Tests provided; run locally to verify. Live provider-account eligibility remains unverified.

See [connection roadmap](docs/CONNECTIONS.md).
