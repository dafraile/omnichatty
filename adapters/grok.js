export default {
  id: 'grok',
  name: 'Grok',
  match: (url) => /^https:\/\/(grok\.com|x\.com\/i\/grok)/.test(url),
  composerSelector: 'div.ProseMirror[contenteditable="true"]',
  async send(page, text) {
    const composer = await page.waitForSelector(this.composerSelector, { timeout: 10000 });
    await composer.click();
    await page.keyboard.press('Meta+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.type(text);
    await page.waitForTimeout(200);

    const sendSelectors = [
      'button[aria-label="Submit"]',
      'button[aria-label="Send"]',
      'button[type="submit"]',
    ];
    for (const sel of sendSelectors) {
      try {
        const btn = await page.waitForSelector(sel, { state: 'visible', timeout: 500 });
        if (btn && !(await btn.isDisabled())) {
          await btn.click();
          return;
        }
      } catch {}
    }
    await page.keyboard.press('Enter');
  },
  async readLatest(page) {
    return await page.evaluate(() => {
      const msgs = document.querySelectorAll('.response-content-markdown');
      const last = msgs[msgs.length - 1];
      return last ? last.innerText : '';
    });
  },
  async isStreaming(page) {
    return await page.evaluate(() => {
      // While streaming Grok shows a Stop button; when idle, Submit is visible.
      if (document.querySelector('button[aria-label="Stop"]')) return true;
      const submit = document.querySelector('button[aria-label="Submit"]');
      // When a response is in-flight, Submit is typically hidden/replaced.
      return !!submit && submit.offsetParent === null;
    });
  }
};
