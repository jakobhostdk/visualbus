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

wss.on('connection', (ws, req) => {
  ws.isAlive = true;
  ws.id = Math.random().toString(36).slice(2, 10);
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  console.log(`[+] ${ws.id} from ${ip} (now ${wss.clients.size})`);

  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', data => {
    // fan out to every other client
    for (const other of wss.clients){
      if (other === ws) continue;
      if (other.readyState !== 1) continue;
      try { other.send(data); } catch (_){}
    }
  });
  ws.on('close', () => {
    console.log(`[-] ${ws.id} (now ${wss.clients.size - 1})`);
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
