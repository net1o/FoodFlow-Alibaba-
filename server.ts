import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { createApiApp } from './src/server/apiApp.ts';

dotenv.config();

interface ClientMeta {
  ws: WebSocket;
  rooms: Set<string>;
}
const wsClients = new Set<ClientMeta>();

function broadcastEvent(room: string, event: string, payload: unknown) {
  const frame = JSON.stringify({ event, room, payload, ts: Date.now() });
  for (const client of wsClients) {
    if (
      client.ws.readyState === WebSocket.OPEN &&
      (client.rooms.has('all') || client.rooms.has(room))
    ) {
      client.ws.send(frame);
    }
  }
}

const app = createApiApp({ onBroadcast: broadcastEvent });
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  const meta: ClientMeta = { ws, rooms: new Set(['all']) };
  wsClients.add(meta);

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw));
      if (msg.type === 'subscribe' && typeof msg.room === 'string') {
        meta.rooms.add(msg.room);
      } else if (msg.type === 'unsubscribe' && typeof msg.room === 'string') {
        meta.rooms.delete(msg.room);
      }
    } catch {
      // Ignore malformed socket frames
    }
  });

  ws.on('close', () => {
    wsClients.delete(meta);
  });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => {
    console.log(`Alibaba Samosa Center platform listening on http://0.0.0.0:${port}`);
  });
}

startServer();
