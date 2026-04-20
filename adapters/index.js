import chatgpt from './chatgpt.js';
import claude from './claude.js';
import gemini from './gemini.js';
import grok from './grok.js';
import openwebui from './openwebui.js';

export const adapters = [chatgpt, claude, gemini, grok, openwebui];

export function findAdapter(url) {
  return adapters.find((a) => a.match(url));
}
