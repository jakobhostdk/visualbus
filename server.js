// visualbus — tiny WebSocket relay for the phosphor-lab fleet.
//
// Every component page connects and sends JSON frames like
//   {"t":"kbd.press","data":{"key":"Z"},"from":"kbd"}
// The server re-broadcasts each frame to every other connected client.
// No auth, no history, no state — just a message fan-out.

const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = parseInt(process.env.PORT || '8080', 10);

// Tiny HTTP side that answers health + reports connection count.
const httpServer = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/health'){
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, clients: wss.clients.size }));
    return;
  }
  res.writeHead(404); res.end();
});

const wss = new WebSocketServer({ server: httpServer });

function roomOf(req){
  try {
    const u = new URL(req.url, 'http://x');
    return u.searchParams.get('room') || 'global';
  } catch (_) { return 'global'; }
}

wss.on('connection', (ws, req) => {
  ws.isAlive = true;
  ws.id = Math.random().toString(36).slice(2, 10);
  ws.room = roomOf(req);
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  console.log(`[+] ${ws.id} from ${ip} room=${ws.room} (now ${wss.clients.size})`);

  ws.on('pong', () => { ws.isAlive = true; });
  // isBinary tells us whether the sender used a text or binary frame.
  // Forward with the same framing so downstream `message` handlers get
  // a string (not a Blob) for JSON payloads.
  ws.on('message', (data, isBinary) => {
    for (const other of wss.clients){
      if (other === ws) continue;
      if (other.readyState !== 1) continue;
      if (other.room !== ws.room) continue;
      try { other.send(data, { binary: isBinary }); } catch (_){}
    }
  });
  ws.on('close', () => {
    console.log(`[-] ${ws.id} room=${ws.room} (now ${wss.clients.size - 1})`);
  });
});

// Keep-alive ping every 25s; drop dead peers.
setInterval(() => {
  for (const ws of wss.clients){
    if (!ws.isAlive){ try { ws.terminate(); } catch(_){} continue; }
    ws.isAlive = false;
    try { ws.ping(); } catch (_){}
  }
}, 25000);

httpServer.listen(PORT, () => {
  console.log(`visualbus relay listening on :${PORT}`);
});
