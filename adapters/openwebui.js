export default {
  id: 'openwebui',
  name: 'OpenWebUI',
  match: (url) => /^https?:\/\/(localhost|127\.0\.0\.1):(8080|3001|8181)\//.test(url),
  composerSelector: '#chat-input',
  async send(page, text) {
    const composer = await page.waitForSelector(this.composerSelector, { timeout: 10000 });
    await composer.click();
    await page.keyboard.press('Meta+A');
    await page.keyboard.press('Backspace');
    await page.keyboard.type(text);
    await page.waitForTimeout(150);

    const sendSelectors = [
      'button#send-message-button',
      'button[aria-label="Send message"]',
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
      const msgs = document.querySelectorAll('.chat-assistant.markdown-prose');
      const last = msgs[msgs.length - 1];
      return last ? last.innerText : '';
    });
  },
  async isStreaming(page) {
    return await page.evaluate(() => {
      return !!document.querySelector(
        'button#stop-response-button, button[aria-label*="stop" i]'
      );
    });
  }
};
