export default {
  id: 'claude',
  name: 'Claude',
  match: (url) => /^https:\/\/claude\.ai\//.test(url),
  composerSelector: 'div[contenteditable="true"].ProseMirror',
  async send(page, text) {
    const composer = await page.waitForSelector(this.composerSelector, { timeout: 10000 });
    await composer.click();
    await page.keyboard.press('Meta+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.type(text);
    await page.waitForTimeout(150);

    const sendSelectors = [
      'button[aria-label="Send Message"]',
      'button[aria-label="Send message"]',
      'button[aria-label^="Send"]',
    ];
    for (const sel of sendSelectors) {
      try {
        const btn = await page.waitForSelector(sel, { state: 'visible', timeout: 500 });
        if (btn && !(await btn.isDisabled())) {
          await btn.click();
          return;
        }
      } catch {
        // try next
      }
    }
    await page.keyboard.press('Enter');
  },
  async readLatest(page) {
    return await page.evaluate(() => {
      const candidates = [
        '[data-testid="assistant-message"]',
        '.font-claude-message',
        '.font-claude-response',
      ];
      for (const sel of candidates) {
        const msgs = document.querySelectorAll(sel);
        if (msgs.length) return msgs[msgs.length - 1].innerText;
      }
      return '';
    });
  },
  async isStreaming(page) {
    return await page.evaluate(() => {
      // Claude shows a Stop button and/or pulsing indicator while streaming.
      if (document.querySelector('button[aria-label*="Stop" i]')) return true;
      if (document.querySelector('[data-is-streaming="true"]')) return true;
      // Extended-thinking in progress.
      if (document.querySelector('[data-testid="thinking"]:not([data-complete])')) return true;
      return false;
    });
  }
};
