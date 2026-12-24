import type { Server } from 'node:http';
import { networkInterfaces } from 'node:os';
import { WebSocketServer, type RawData, type WebSocket } from 'ws';
import { ONLINE_PATH, type ServerMessage } from '../net/protocol';
import type { Peer, Rooms } from './rooms';

const MAX_CONNECTIONS = 500;
/** Messages a connection may send in one go, and how many it regains per second. */
const BURST = 40;
const REFILL = 4;
const HEARTBEAT = 20_000;

/** Answers game connections on `server`. Every other upgrade request is left alone. Returns a function that stops it. */
export function serveOnline(server: Server, rooms: Rooms, publicUrl: string | null = null): () => void {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false });
  const alive = new WeakSet<WebSocket>();

  server.on('upgrade', (req, socket, head) => {
    if (new URL(req.url ?? '/', 'http://x').pathname !== `/${ONLINE_PATH}`) return;
    if (wss.clients.size >= MAX_CONNECTIONS) {
      socket.end('HTTP/1.1 503 Service Unavailable\r\n\r\n');
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => connect(ws, publicUrl ?? homeAddress(req.headers.host)));
  });

  const connect = (ws: WebSocket, base: string | null) => {
    const peer: Peer = {
      base,
      send: (m: ServerMessage) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)),
      close: () => ws.close(),
    };
    let tokens = BURST;
    let last = Date.now();
    alive.add(ws);
    ws.on('pong', () => alive.add(ws));
    ws.on('error', () => ws.terminate());
    ws.on('close', () => rooms.drop(peer));
    ws.on('message', (raw: RawData) => {
      const now = Date.now();
      tokens = Math.min(BURST, tokens + ((now - last) / 1000) * REFILL) - 1;
      last = now;
      if (tokens < 0) return ws.terminate();
      let data: unknown;
      try {
        data = JSON.parse(raw.toString());
      } catch {
        return ws.terminate();
      }
      rooms.receive(peer, data);
    });
  };

  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.delete(ws)) ws.terminate();
      else ws.ping();
    }
  }, HEARTBEAT);
  const sweep = setInterval(() => rooms.sweep(), 600_000);

  return () => {
    clearInterval(beat);
    clearInterval(sweep);
    for (const ws of wss.clients) ws.terminate();
    wss.close();
  };
}

/** Whoever opened the game as "localhost" needs another address to give to phones on the same network. */
function homeAddress(host: string | undefined): string | null {
  const match = /^(?:localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.exec(host ?? '');
  if (!match) return null;
  const rank = (ip: string) => (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
  const own = Object.values(networkInterfaces())
    .flatMap((list) => list ?? [])
    .filter((a) => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.'))
    .map((a) => a.address)
    .sort((a, b) => rank(a) - rank(b));
  return own[0] ? `http://${own[0]}${match[1] ?? ''}/` : null;
}
