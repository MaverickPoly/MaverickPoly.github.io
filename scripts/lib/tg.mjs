// Shared helpers for the Telegram scripts: reading the channel config,
// loading/saving channel JSON, and turning Telegram formatting into HTML.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';

/** Reads the `channels` block of src/site.config.ts (one channel per line). */
export function readChannels(file = 'src/site.config.ts') {
  const src = readFileSync(file, 'utf8');
  const start = src.indexOf('export const channels');
  const block = src.slice(start, src.indexOf('} as const', start));
  const out = {};
  for (const m of block.matchAll(/^\s*(\w+):\s*\{(.*)\},?\s*$/gm)) {
    const fields = Object.fromEntries([...m[2].matchAll(/(\w+):\s*'([^']*)'/g)].map((f) => [f[1], f[2]]));
    out[m[1]] = {
      username: (fields.username || '').trim().replace(/^@/, ''),
      chatId: (fields.chatId || '').trim(),
      title: fields.title || m[1],
    };
  }
  return out;
}

const dataFile = (key) => `src/data/telegram/${key}.json`;

/** Saved posts for a channel as a Map keyed by msgId (sample posts dropped). */
export function loadPosts(key) {
  const f = dataFile(key);
  const list = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')).filter((p) => !p.sample) : [];
  return new Map(list.map((p) => [p.msgId, p]));
}

export function savePosts(key, map) {
  mkdirSync('src/data/telegram', { recursive: true });
  const all = [...map.values()].sort((a, b) => b.msgId - a.msgId);
  writeFileSync(dataFile(key), JSON.stringify(all, null, 2) + '\n');
  return all.length;
}

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const hashtagsOf = (text) =>
  [...new Set([...text.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase()))];

/** Private channel message link (works for channel members): t.me/c/<id>/<msg> */
export const privateLink = (chatId, msgId) => `https://t.me/c/${String(chatId).replace(/^-100/, '')}/${msgId}`;

const safeHref = (u) => (/^(https?:|mailto:|tg:)/i.test(u) ? u : `https://${u}`);
function wrap(type, inner, e = {}) {
  switch (type) {
    case 'bold': return `<b>${inner}</b>`;
    case 'italic': return `<i>${inner}</i>`;
    case 'underline': return `<u>${inner}</u>`;
    case 'strikethrough': return `<s>${inner}</s>`;
    case 'spoiler': return `<span class="tg-spoiler">${inner}</span>`;
    case 'code': return `<code>${inner}</code>`;
    case 'pre': return `<pre><code>${inner}</code></pre>`;
    case 'blockquote': case 'expandable_blockquote': return `<blockquote>${inner}</blockquote>`;
    case 'text_link': return `<a href="${esc(safeHref(e.url || e.href || ''))}" target="_blank" rel="noopener">${inner}</a>`;
    case 'url': case 'link': return `<a href="${esc(safeHref(e.text ?? ''))}" target="_blank" rel="noopener">${inner}</a>`;
    case 'email': return `<a href="mailto:${esc(e.text ?? '')}">${inner}</a>`;
    case 'mention': return `<a href="https://t.me/${esc((e.text ?? '').slice(1))}" target="_blank" rel="noopener">${inner}</a>`;
    case 'hashtag': return `<a class="tag">${inner}</a>`;
    default: return inner;
  }
}
const finish = (html) => html.replace(/\n/g, '<br>');

/**
 * Bot API: text + entities (offsets in UTF-16 code units, may nest) → HTML.
 */
export function entitiesToHtml(text = '', entities = []) {
  if (!text) return '';
  const opens = new Map(), closes = new Map();
  const sorted = [...entities].sort((a, b) => a.offset - b.offset || b.length - a.length);
  for (const e of sorted) {
    const end = e.offset + e.length;
    const ent = { ...e, text: text.slice(e.offset, end) };
    (opens.get(e.offset) ?? opens.set(e.offset, []).get(e.offset)).push(ent);
    (closes.get(end) ?? closes.set(end, []).get(end)).unshift(ent);
  }
  // Build a tree with a stack so nested entities wrap correctly.
  const root = { children: [] }; const stack = [root];
  let buf = '';
  const flush = () => { if (buf) { stack.at(-1).children.push(esc(buf)); buf = ''; } };
  for (let i = 0; i <= text.length; i++) {
    if (closes.has(i)) {
      flush();
      for (const ent of closes.get(i)) {
        const idx = stack.findLastIndex((n) => n.ent === ent);
        if (idx > 0) {
          while (stack.length > idx) {
            const node = stack.pop();
            stack.at(-1).children.push(wrap(node.ent.type, node.children.join(''), node.ent));
          }
        }
      }
    }
    if (opens.has(i)) { flush(); for (const ent of opens.get(i)) { const node = { ent, children: [] }; stack.push(node); } }
    if (i < text.length) buf += text[i];
  }
  flush();
  while (stack.length > 1) { const node = stack.pop(); stack.at(-1).children.push(wrap(node.ent.type, node.children.join(''), node.ent)); }
  return finish(root.children.join(''));
}

/**
 * Telegram Desktop export: `text_entities` is a flat list of {type, text, href?}.
 */
export function exportEntitiesToHtml(parts = []) {
  if (typeof parts === 'string') return finish(esc(parts));
  return finish(parts.map((p) => {
    if (typeof p === 'string') return esc(p);
    const inner = esc(p.text ?? '');
    return p.type === 'plain' ? inner : wrap(p.type, inner, p);
  }).join(''));
}
export const exportPlainText = (parts = []) =>
  typeof parts === 'string' ? parts : parts.map((p) => (typeof p === 'string' ? p : p.text ?? '')).join('');
