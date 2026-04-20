const grid = document.getElementById('grid');
const form = document.getElementById('composer');
const input = document.getElementById('input');
const status = document.getElementById('status');
const refreshBtn = document.getElementById('refresh');

let targets = [];
const panels = new Map();

async function refreshTargets() {
  try {
    const res = await fetch('/api/targets');
    if (!res.ok) throw new Error((await res.json()).error || res.statusText);
    targets = await res.json();
    status.textContent = targets.length
      ? `${targets.length} tab${targets.length === 1 ? '' : 's'} connected`
      : 'no providers detected — open ChatGPT / Claude / OpenWebUI in the debug browser';
    render();
  } catch (e) {
    status.textContent = `browser not reachable — run ./launch-chrome.sh (${e.message})`;
  }
}

function labelFor(t) {
  // Prefer the page title; strip noisy prefixes and fall back to the provider name.
  const t0 = (t.title || '').replace(/^\(\d+\)\s*/, '').trim();
  if (!t0 || t0.toLowerCase() === t.name.toLowerCase()) return t.name;
  return `${t.name} — ${t0}`;
}

function render() {
  const existingIds = new Set(panels.keys());
  const nextIds = new Set(targets.map((t) => t.id));
  for (const id of existingIds) {
    if (!nextIds.has(id)) {
      panels.get(id).remove();
      panels.delete(id);
    }
  }
  for (const t of targets) {
    let el = panels.get(t.id);
    if (!el) {
      el = document.createElement('section');
      el.className = 'panel';
      el.innerHTML = `
        <header>
          <strong class="label"></strong>
          <span class="state"></span>
        </header>
        <pre class="out"></pre>
      `;
      grid.appendChild(el);
      panels.set(t.id, el);
    }
    el.querySelector('.label').textContent = labelFor(t);
  }
}

function setState(id, s) {
  const p = panels.get(id);
  if (p) p.querySelector('.state').textContent = s;
}
function setOut(id, text) {
  const p = panels.get(id);
  if (p) p.querySelector('.out').textContent = text;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  for (const t of targets) {
    setOut(t.id, '');
    setState(t.id, 'queued…');
  }
  const res = await fetch('/api/broadcast', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    status.textContent = 'broadcast failed: ' + (err.error || res.statusText);
  }
});

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    form.requestSubmit();
  }
});

refreshBtn.addEventListener('click', refreshTargets);

const wsProto = location.protocol === 'https:' ? 'wss' : 'ws';
const ws = new WebSocket(`${wsProto}://${location.host}`);
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.type === 'sending') setState(m.id, 'sending…');
  else if (m.type === 'sent') setState(m.id, 'waiting…');
  else if (m.type === 'reply') { setOut(m.id, m.text); setState(m.id, 'streaming…'); }
  else if (m.type === 'done') setState(m.id, 'done');
  else if (m.type === 'error') setState(m.id, 'error: ' + m.error);
});

refreshTargets();
setInterval(refreshTargets, 5000);
