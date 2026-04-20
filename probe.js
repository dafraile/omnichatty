// Inspect live DOM on each open provider tab to find the right selectors.
import { chromium } from 'playwright-core';

const CDP_URL = process.env.CDP_URL || 'http://localhost:9222';
const browser = await chromium.connectOverCDP(CDP_URL);
const pages = browser.contexts().flatMap((c) => c.pages());

const PATTERNS = [
  { name: 'Gemini', re: /^https:\/\/gemini\.google\.com\// },
  { name: 'Grok', re: /^https:\/\/(grok\.com|x\.com\/i\/grok)/ },
  { name: 'OpenWebUI', re: /^https?:\/\/(localhost|127\.0\.0\.1):\d+/ },
];

for (const page of pages) {
  const url = page.url();
  const which = PATTERNS.find((p) => p.re.test(url));
  if (!which) continue;

  console.log('\n========================');
  console.log(`${which.name}: ${url}`);
  console.log('========================');

  const info = await page.evaluate(() => {
    const out = {};
    const serialize = (el) => {
      if (!el) return null;
      const id = el.id ? `#${el.id}` : '';
      const cls = el.className && typeof el.className === 'string'
        ? '.' + el.className.split(/\s+/).filter(Boolean).slice(0, 4).join('.')
        : '';
      const role = el.getAttribute && el.getAttribute('role');
      const aria = el.getAttribute && el.getAttribute('aria-label');
      const placeholder = el.getAttribute && el.getAttribute('placeholder');
      const testid = el.getAttribute && el.getAttribute('data-testid');
      const contenteditable = el.getAttribute && el.getAttribute('contenteditable');
      return {
        tag: el.tagName.toLowerCase(),
        id,
        cls,
        role: role || undefined,
        aria: aria || undefined,
        placeholder: placeholder || undefined,
        testid: testid || undefined,
        contenteditable: contenteditable || undefined,
        disabled: el.disabled || undefined,
        visible: !!(el.offsetWidth || el.offsetHeight),
      };
    };

    out.textareas = [...document.querySelectorAll('textarea')].map(serialize);
    out.contenteditables = [...document.querySelectorAll('[contenteditable="true"]')].map(serialize);
    out.buttons_with_send = [...document.querySelectorAll('button')]
      .filter((b) => /send|submit|stop|generate|pause/i.test((b.getAttribute('aria-label') || '') + ' ' + b.className + ' ' + (b.innerText || '').slice(0, 20)))
      .slice(0, 10)
      .map(serialize);
    out.testids = [...new Set([...document.querySelectorAll('[data-testid]')].map((e) => e.getAttribute('data-testid')))].slice(0, 30);
    // Likely message containers: repeated elements with long text
    const containers = {};
    document.querySelectorAll('div, article, section').forEach((el) => {
      const t = el.innerText || '';
      if (t.length < 40 || t.length > 5000) return;
      const cls = (typeof el.className === 'string' ? el.className : '')
        .split(/\s+/).filter(Boolean).slice(0, 3).join('.');
      if (!cls) return;
      const key = '.' + cls;
      containers[key] = (containers[key] || 0) + 1;
    });
    out.repeated_classes = Object.entries(containers)
      .filter(([, n]) => n >= 1 && n < 10)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15);
    return out;
  });

  console.log('textareas:', JSON.stringify(info.textareas, null, 2));
  console.log('contenteditables:', JSON.stringify(info.contenteditables, null, 2));
  console.log('send-ish buttons:', JSON.stringify(info.buttons_with_send, null, 2));
  console.log('data-testids:', info.testids);
  console.log('repeated container classes:', info.repeated_classes);
}

await browser.close();
