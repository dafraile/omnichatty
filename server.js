import express from 'express';
import { WebSocketServer } from 'ws';
import { chromium } from 'playwright-core';
import path from 'path';
import { fileURLToPath } from 'url';
import { randomUUID } from 'crypto';
import { findAdapter } from './adapters/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const CDP_URL = process.env.CDP_URL || 'http://localhost:9222';

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

let browser = null;

async function ensureBrowser() {
  if (browser && browser.isConnected && browser.isConnected()) return browser;
  browser = await chromium.connectOverCDP(CDP_URL);
  browser.on('disconnected', () => { browser = null; pageIds = new WeakMap(); });
  return browser;
}

// Stable per-tab id so multiple tabs of the same provider stay distinguishable.
let pageIds = new WeakMap();
function idFor(page) {
  let id = pageIds.get(page);
  if (!id) { id = randomUUID(); pageIds.set(page, id); }
  return id;
}

async function getTargets() {
  const b = await ensureBrowser();
  const pages = b.contexts().flatMap((c) => c.pages());
  const targets = [];
  for (const page of pages) {
    let url = '';
    try { url = page.url(); } catch { continue; }
    const adapter = findAdapter(url);
    if (!adapter) continue;
    let title = '';
    try { title = await page.title(); } catch {}
    targets.push({ id: idFor(page), adapter, page, url, title });
  }
  return targets;
}

app.get('/api/targets', async (_req, res) => {
  try {
    const targets = await getTargets();
    res.json(targets.map((t) => ({
      id: t.id,
      adapter: t.adapter.id,
      name: t.adapter.name,
      url: t.url,
      title: t.title,
    })));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/broadcast', async (req, res) => {
  const text = (req.body && req.body.text) || '';
  if (!text.trim()) return res.status(400).json({ error: 'missing text' });
  try {
    const targets = await getTargets();
    if (!targets.length) return res.status(404).json({ error: 'no provider tabs open' });
    for (const t of targets) {
      (async () => {
        try {
          broadcastWs({ type: 'sending', id: t.id });
          await t.adapter.send(t.page, text);
          broadcastWs({ type: 'sent', id: t.id });
          pollReply(t);
        } catch (e) {
          broadcastWs({ type: 'error', id: t.id, error: e.message });
        }
      })();
    }
    res.json({ ok: true, count: targets.length });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

const server = app.listen(PORT, () => {
  console.log(`omnichatty → http://localhost:${PORT}`);
  console.log(`connecting to Chrome at ${CDP_URL}`);
});

const wss = new WebSocketServer({ server });
const clients = new Set();
wss.on('connection', (ws) => {
  clients.add(ws);
  ws.on('close', () => clients.delete(ws));
});
function broadcastWs(msg) {
  const data = JSON.stringify(msg);
  for (const ws of clients) if (ws.readyState === 1) ws.send(data);
}

const pollers = new Map();
function pollReply(target) {
  const key = target.id;
  if (pollers.has(key)) { clearInterval(pollers.get(key)); pollers.delete(key); }
  let last = '';
  let stable = 0;
  const started = Date.now();
  const iv = setInterval(async () => {
    if (Date.now() - started > 120_000) {
      clearInterval(iv); pollers.delete(key);
      broadcastWs({ type: 'done', id: target.id });
      return;
    }
    try {
      const [text, streaming] = await Promise.all([
        target.adapter.readLatest(target.page),
        target.adapter.isStreaming ? target.adapter.isStreaming(target.page) : Promise.resolve(false),
      ]);
      if (text && text !== last) {
        last = text; stable = 0;
        broadcastWs({ type: 'reply', id: target.id, text });
      } else if (streaming) {
        stable = 0;
      } else {
        stable++;
        if (last && stable >= 8) {
          clearInterval(iv); pollers.delete(key);
          broadcastWs({ type: 'done', id: target.id });
        }
      }
    } catch {
      // ignore transient errors; page might be navigating
    }
  }, 500);
  pollers.set(key, iv);
}
