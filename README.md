# MCVerse Companion AI

A Bedrock-native companion foundation for the MCVerse PaperMC + Geyser server.

## Stage 1 (this build)
- Connects as a real Bedrock client through Geyser.
- Uses Microsoft/Xbox device-code authentication (no password stored in this repository).
- Reconnects with capped backoff after disconnects.
- Web dashboard with connection status and an authenticated chat control.
- Installable Android-friendly PWA control centre at `/app` for status monitoring and AI task-plan previews.
- In-game `!companion help`, `!companion status`, `!companion players`, and `!companion where` commands.
- Initial world awareness from Bedrock packets: nearby player names/positions and the bot's position when provided by the server.
- No AFK movement loops, fake uptime claims, embedded credentials, or hard-coded server secrets.

This is a foundation, not yet a full autonomous Minecraft player. The raw Bedrock protocol client does not provide Mineflayer-style world pathfinding, inventory planning, mining, crafting, or building. Those capabilities need a separate Bedrock world/action layer and must be tested against the exact Geyser setup before being advertised as working.

## Requirements
- Node.js 20 or newer
- A Bedrock account/profile allowed to join your server
- MCVerse online with Geyser enabled and its Bedrock UDP port reachable

## Setup
1. Copy `.env.example` to `.env`.
2. Set `MC_HOST`, `MC_PORT`, and `BOT_GAMERTAG`.
3. Set a long random `DASHBOARD_TOKEN`.
4. Run `npm install`, then `npm start`.
5. On first login, follow the Microsoft device sign-in instructions printed in the terminal. Never share the code or sign-in link with anyone.
6. Open `http://localhost:3000` for the dashboard.

For Aternos, start the server first. A free cloud host may sleep or stop processes; this project does not bypass host limits or guarantee 24/7 uptime.

## Environment
See `.env.example`. Authentication tokens are stored under `.auth/` and are excluded from Git.

## Companion control app\nOpen `https://<your-railway-domain>/app` on Android Chrome. Use the browser menu to install it to the home screen. The app monitors public read-only status and uses the dashboard token for protected task-plan requests. It is currently a control-app shell: plans are previews only and do not execute in-world actions.\n\n## Dashboard API
- `GET /api/status` — public, read-only status
- `POST /api/chat` — requires `Authorization: Bearer <DASHBOARD_TOKEN>`, JSON body `{"message":"Hello MCVerse!"}`

## Safety and security
- Do not commit `.env`, `.auth/`, access tokens, or dashboard tokens.
- Rotate any webhook or credential that was previously committed in the old AFK bot.
- Use a separate account you are authorized to use and follow Microsoft, Minecraft, and server rules.

## Roadmap
1. Bedrock connection + dashboard (current)
2. Bedrock world-state decoding and safe movement/action primitives
3. Follow/home/explore tasks with explicit owner controls
4. Inventory, crafting, farming, and building planners
5. Optional AI chat/task planner with strict command allowlists and persistent task memory

## License
MIT
