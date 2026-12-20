# Deployment guide — milestone 1 and the eventual online game

## What can be deployed today

This milestone is a **static browser experience**. It has no game server, accounts, database, voice, AI provider, or secret keys. There is nothing to configure in `.env` and no paid API is required.

### Run on your computer

1. Install Node.js 22.12 or newer and npm.
2. Download/clone the repository.
3. From the repository directory, run `npm ci`.
4. Run `npm run dev` and open the URL Vite prints (normally `http://localhost:5173`).
5. Verify `npm run check`, `npm test`, and `npm run build` pass.

### Put the M1 build on a website

1. Run `npm ci` and `npm run build` on your computer or build machine.
2. The production files are generated in `dist/`. Upload that directory to any static-file host that supports HTTPS. No Node process, WebSocket port, database, domain, or environment variable is needed for this build.
3. If you own a domain, point its DNS records to that host and enable its HTTPS certificate. Follow the host's current setup wizard; exact screens and pricing change over time.
4. Open the HTTPS URL on a desktop browser, test movement/zoom/map/pause, and check the browser console for WebGL errors.

Static-host free tiers and domain prices change. Compare the provider's current pricing before signing up. This M1 client makes no backend requests and has no AI/TTS usage charges.

## What is required before online play can be deployed

Do **not** follow this section as if it were already available: the backend is not implemented in M1. Online access should wait for the server-authoritative milestone and security review.

A later small closed test will likely need:

- A Linux VPS or container host with a stable public IPv4 address; for an early 5–10-player-room test, plan around 2–4 vCPU and 4–8 GB RAM as an unbenchmarked starting point, then load-test and resize. This is a planning assumption, not a capacity guarantee.
- A separately backed-up PostgreSQL database (or a managed PostgreSQL service).
- A domain and HTTPS reverse proxy (e.g. Caddy/Nginx) for the client, API and secure WebSocket (`wss://`) traffic.
- A separately configured WebRTC/voice service such as LiveKit. Voice media may need UDP ports and a TURN relay; ordinary HTTPS proxying alone is not enough.
- Provider accounts/keys for any chosen narrative model and TTS service, stored only as server environment secrets.

### Beginner deployment sequence for a future online release

1. **Choose the host only after M4 has a release build.** Select a VPS in a region near the players. For the first friends test, a single 2–4 vCPU / 4–8 GB machine can be a starting experiment; database, voice media and AI may need separate managed services or a larger plan. Keep a budget ceiling and billing alerts.
2. **Create the server account and secure access.** Use SSH keys, disable password login after confirming key access, create a non-root deployment user, and enable automatic security updates. Do not paste private keys into this repository.
3. **Set up the database.** Create a PostgreSQL instance, a database and a least-privilege application user. Restrict database networking to the game service, run the versioned migrations, and test a backup restore before adding real profiles.
4. **Configure secrets.** Populate the server's private environment/secret manager from a documented `.env.example` created in the later milestone. Use separate development and production secrets; never put provider keys in `client/`, Vite variables or the browser bundle.
5. **Build and run the service.** Install the pinned Node runtime, deploy the source/build artifact, run migrations, and start the server under a managed process/container supervisor with health checks and log rotation. This repository does not yet include the server command or container files.
6. **Connect the domain.** Add DNS records for the site and API/voice hostnames. Configure a reverse proxy and HTTPS certificates. Permit only the required inbound ports; game-state traffic should use TLS WebSockets on 443 where possible.
7. **Configure voice separately.** Deploy/enable the chosen voice infrastructure, configure its public URL, TLS, UDP/TURN firewall rules and credentials, and verify that spectator and distance/mute rules are enforced. The current client has no microphone or voice code.
8. **Test with friends safely.** First use a private test room and synthetic accounts; test 5, then 10 clients, disconnect/reconnect, room isolation, invalid messages, server restarts, and voice on real networks. Never test anti-cheat by putting production secrets in the browser.
9. **Operate it.** Monitor CPU/RAM, room counts, latency, disconnects and database health; retain logs without unnecessary personal data; schedule encrypted off-site backups and rehearse restoration. Keep an incident/contact plan and update process.

## Costs and external services

- **Current M1:** no paid backend/API dependencies. Static hosting/domain costs depend on the selected provider; check current prices and renewal rates.
- **Future online:** VPS, database, domain, backups, bandwidth, voice/TURN, language-model calls, TTS generation and audio storage can all add recurring or usage-based costs. No provider is selected yet, so pricing is deliberately not invented here. Before M5–M7 ship, add a dated comparison of provider plans, estimates per match/minute, retention, data region and budget limits.
