export default {
  id: 'gemini',
  name: 'Gemini',
  match: (url) => /^https:\/\/gemini\.google\.com\//.test(url),
  composerSelector: '.ql-editor[contenteditable="true"][role="textbox"]',
  async send(page, text) {
    const composer = await page.waitForSelector(this.composerSelector, { timeout: 10000 });
    await composer.click();
    await page.keyboard.press('Meta+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.type(text);
    await page.waitForTimeout(250);

    const sendSelectors = [
      'button.send-button[aria-label="Send message"]',
      'button[aria-label="Send message"]',
      'button.send-button',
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
      // message-content is an Angular custom element that holds just the answer
      // without the "Show thinking / Gemini said" chrome from the outer container.
      const msgs = document.querySelectorAll('message-content');
      if (msgs.length) return msgs[msgs.length - 1].innerText;
      const fallback = document.querySelectorAll('.markdown.markdown-main-panel');
      if (fallback.length) return fallback[fallback.length - 1].innerText;
      return '';
    });
  },
  async isStreaming(page) {
    return await page.evaluate(() => {
      // While generating, the last response-footer is missing the "complete" class
      // and a Stop generating button appears.
      if (document.querySelector('button[aria-label*="Stop" i]')) return true;
      const footers = document.querySelectorAll('.response-footer');
      const last = footers[footers.length - 1];
      return !!last && !last.classList.contains('complete');
    });
  }
};
