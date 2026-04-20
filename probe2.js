// Second probe: find assistant-message containers on Gemini and OpenWebUI.
import { chromium } from 'playwright-core';

const CDP_URL = process.env.CDP_URL || 'http://localhost:9222';
const browser = await chromium.connectOverCDP(CDP_URL);
const pages = browser.contexts().flatMap((c) => c.pages());

for (const page of pages) {
  const url = page.url();
  if (!/gemini\.google\.com|localhost:8080|grok\.com/.test(url)) continue;
  console.log('\n=====', url, '=====');

  const info = await page.evaluate(() => {
    const out = { tagSurvey: {}, attrs: [] };
    // Check for custom Angular elements (Gemini) and role="article" etc.
    const interesting = ['model-response', 'message-content', 'user-query', 'chat-window',
                         'response-element', 'custom-elements',
                         '[data-message-role]', '[data-role]', '[role="article"]',
                         '.message', '.assistant', '.chat-message', '.response-container',
                         '.markdown-prose', '.prose', '.markdown'];
    for (const sel of interesting) {
      const els = document.querySelectorAll(sel);
      if (els.length) {
        out.tagSurvey[sel] = [...els].slice(0, 3).map(e => ({
          count: els.length,
          sample_class: (typeof e.className === 'string' ? e.className : '').split(/\s+/).slice(0,4).join(' '),
          sample_text: (e.innerText || '').slice(0, 100),
        }));
      }
    }
    // Also: find parents of visible markdown-like content
    document.querySelectorAll('[class*="markdown" i], [class*="prose" i], [class*="response" i]').forEach(el => {
      const cls = typeof el.className === 'string' ? el.className.split(/\s+/).slice(0,5).join('.') : '';
      if (cls) out.attrs.push('.' + cls);
    });
    out.attrs = [...new Set(out.attrs)].slice(0, 20);
    return out;
  });

  console.log('tag survey:', JSON.stringify(info.tagSurvey, null, 2));
  console.log('markdown/prose/response classes:', info.attrs);
}

await browser.close();
