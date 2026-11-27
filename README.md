# visualbus

WebSocket relay for the phosphor-lab component fleet. Every component
page (`visualz80`, `visualula`, `visualzxkbd`, ...) opens a WebSocket
to `wss://visualbus.traeck.it/`, posts JSON frames of shape

```json
{ "t": "kbd.press", "data": { "key": "Z" }, "from": "kbd" }
```

The server broadcasts each frame to every other connected client. No
auth, no persistence, no history — just a fan-out.

Why: `window.parent` / `window.opener` relaying works when iframes are
inside the deck, but third-party storage partitioning and browser
popup rules make it fragile across popped-out tabs. A dedicated WS
hub sidesteps every one of those browser-level restrictions.

## Local

```
npm install
node server.js        # listens on :8080
```

Health probe:
```
curl http://localhost:8080/health
```

## Deploy

Pushes to `main` build and deploy to the Hetzner swarm at
[visualbus.traeck.it](https://visualbus.traeck.it). Traefik handles
the HTTP Upgrade automatically.
