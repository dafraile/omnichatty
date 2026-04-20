export default {
  id: 'chatgpt',
  name: 'ChatGPT',
  match: (url) => /^https:\/\/(chat\.openai\.com|chatgpt\.com)\//.test(url),
  composerSelector: '#prompt-textarea',
  async send(page, text) {
    const composer = await page.waitForSelector(this.composerSelector, { timeout: 10000 });
    await composer.click();
    await page.keyboard.press('Meta+A');
    await page.keyboard.press('Backspace');

    // Type char-by-char so the Lexical editor's keydown listeners fire and
    // React marks the composer dirty — otherwise the send button stays disabled.
    await page.keyboard.type(text);

    // Give React a tick to enable the button.
    await page.waitForTimeout(200);

    const sendSelectors = [
      'button[data-testid="send-button"]',
      'button[data-testid="composer-send-button"]',
      'button#composer-submit-button',
      'button[aria-label="Send prompt"]',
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
    // Fallback: just press Enter.
    await page.keyboard.press('Enter');
  },
  async readLatest(page) {
    return await page.evaluate(() => {
      const msgs = document.querySelectorAll('[data-message-author-role="assistant"]');
      const last = msgs[msgs.length - 1];
      return last ? last.innerText : '';
    });
  },
  async isStreaming(page) {
    return await page.evaluate(() => {
      // ChatGPT shows a stop button while generating.
      return !!document.querySelector('button[data-testid="stop-button"], button[aria-label="Stop generating"]');
    });
  }
};
