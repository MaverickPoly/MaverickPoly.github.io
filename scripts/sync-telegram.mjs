// ─────────────────────────────────────────────────────────────────────────
//  Telegram → static site sync
//
//  Reads each public channel's web preview (https://t.me/s/<username>),
//  saves posts to src/data/telegram/<key>.json, downloads photos to
//  public/tg/<key>/, and imports Telegraph articles linked from Altair Daily
//  into src/content/articles/. Safe to run as often as you like: it only
//  fetches what's new and never deletes anything you already have.
//
//  Usage:  npm run sync              (all channels)
//          npm run sync -- daily     (one channel)
//  Env:    MAX_PAGES=200             (how far back to go on the first run)
// ─────────────────────────────────────────────────────────────────────────
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { readChannels as readConfig } from './lib/tg.mjs';

const UA = 'Mozilla/5.0 (compatible; StaticSiteSync/1.0)';
const MAX_PAGES = Number(process.env.MAX_PAGES || 200);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Public channels only: those with a `username` in src/site.config.ts
const readChannels = () => Object.fromEntries(Object.entries(readConfig()).map(([k, c]) => [k, c.username]));

async function get(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en' }, redirect: 'follow' });
      if (res.ok) return res;
      if (res.status === 429) await sleep(5000 * (i + 1));
    } catch {}
    await sleep(1500 * (i + 1));
  }
  throw new Error(`Failed to fetch ${url}`);
}

// ── HTML cleaning ─────────────────────────────────────────────────────────
const ALLOWED = new Set(['a', 'b', 'strong', 'i', 'em', 'u', 's', 'del', 'code', 'pre', 'br', 'blockquote', 'span', 'tg-spoiler']);
function cleanHtml(node, username) {
  // Telegram renders emoji as <i class="emoji" style="…"><b>😀</b></i>
  node.querySelectorAll('i.emoji').forEach((e) => e.replaceWith(e.text));
  const walk = (el) => {
    for (const child of [...el.childNodes]) {
      if (child.nodeType !== 1) continue;
      walk(child);
      const tag = child.rawTagName?.toLowerCase();
      if (!ALLOWED.has(tag)) { child.replaceWith(child.innerHTML); continue; }
      const href = child.getAttribute?.('href');
      const isSpoiler = (child.getAttribute?.('class') || '').includes('tg-spoiler');
      for (const k of Object.keys(child.attributes || {})) child.removeAttribute(k);
      if (tag === 'a' && href) {
        const fixed = href.startsWith('?q=') ? `https://t.me/s/${username}${href}` : href;
        child.setAttribute('href', fixed);
        if (/^https?:/.test(fixed)) { child.setAttribute('target', '_blank'); child.setAttribute('rel', 'noopener'); }
      }
      if (tag === 'span' && isSpoiler) child.setAttribute('class', 'tg-spoiler');
    }
  };
  walk(node);
  return node.innerHTML.trim();
}
const htmlToText = (html) =>
  parse(html.replace(/<br\s*\/?>/gi, '\n')).text.replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

// ── Parse one t.me/s page ────────────────────────────────────────────────
function parsePage(html, key, username) {
  const root = parse(html);
  const posts = [];
  for (const msg of root.querySelectorAll('.tgme_widget_message[data-post]')) {
    if (msg.classList.contains('service_message')) continue;
    const msgId = Number(msg.getAttribute('data-post').split('/').pop());
    const time = msg.querySelector('.tgme_widget_message_date time')?.getAttribute('datetime');
    if (!msgId || !time) continue;
    const bubble = msg.querySelector('.tgme_widget_message_bubble');
    // the post's own text (not the text of a message it replies to)
    const textEl = (bubble?.querySelectorAll('.tgme_widget_message_text') ?? [])
      .find((el) => !el.closest('.tgme_widget_message_reply')) ?? null;
    const html = textEl ? cleanHtml(textEl, username) : '';
    const photoUrls = msg
      .querySelectorAll('.tgme_widget_message_photo_wrap, .tgme_widget_message_video_thumb, .link_preview_image')
      .map((el) => (el.getAttribute('style') || '').match(/url\(['"]?(.*?)['"]?\)/)?.[1])
      .filter(Boolean);
    const text = html ? htmlToText(html) : '';
    posts.push({
      id: `${key}-${msgId}`,
      msgId,
      channel: key,
      date: new Date(time).toISOString(),
      text,
      html,
      photoUrls,
      hashtags: [...new Set([...text.matchAll(/#([\p{L}\p{N}_]+)/gu)].map((m) => m[1].toLowerCase()))],
      views: msg.querySelector('.tgme_widget_message_views')?.text.trim(),
      link: `https://t.me/${username}/${msgId}`,
    });
  }
  return posts;
}

async function download(url, dest) {
  if (existsSync(dest)) return true;
  try {
    const res = await get(url);
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
    return true;
  } catch { return false; }
}

// ── Telegraph → Markdown article ─────────────────────────────────────────
function telegraphNodes(nodes = []) {
  return nodes.map((n) => {
    if (typeof n === 'string') return n.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const tag = n.tag === 'figure' || n.tag === 'figcaption' || /^(p|h3|h4|a|b|strong|i|em|u|s|code|pre|blockquote|ul|ol|li|br|hr|img)$/.test(n.tag) ? n.tag : 'span';
    const t = tag === 'h3' ? 'h2' : tag === 'h4' ? 'h3' : tag;
    const attrs = [];
    if (n.attrs?.href) attrs.push(`href="${n.attrs.href.startsWith('/') ? 'https://telegra.ph' + n.attrs.href : n.attrs.href}"`);
    if (n.attrs?.src) attrs.push(`src="${n.attrs.src.startsWith('/') ? 'https://telegra.ph' + n.attrs.src : n.attrs.src}"`, 'alt=""', 'loading="lazy"');
    if (t === 'br' || t === 'hr' || t === 'img') return `<${t} ${attrs.join(' ')}/>`;
    return `<${t}${attrs.length ? ' ' + attrs.join(' ') : ''}>${telegraphNodes(n.children)}</${t}>`;
  }).join('');
}
async function importTelegraph(post) {
  const links = [...post.html.matchAll(/https?:\/\/(?:telegra\.ph|graph\.org)\/([\w-]+)/g)].map((m) => m[1]);
  for (const path of new Set(links)) {
    const slug = path.toLowerCase().replace(/-\d{2}-\d{2}(-\d+)?$/, '');
    const file = `src/content/articles/${slug}.md`;
    if (existsSync(file)) continue;
    try {
      const data = await (await get(`https://api.telegra.ph/getPage/${path}?return_content=true`)).json();
      if (!data.ok) continue;
      const p = data.result;
      const body = telegraphNodes(p.content);
      const desc = (p.description || '').replace(/"/g, '\\"').slice(0, 220);
      const tags = post.hashtags.filter((t) => !['longread', 'article'].includes(t));
      writeFileSync(file, `---\ntitle: "${p.title.replace(/"/g, '\\"')}"\ndescription: "${desc}"\ndate: ${post.date}\ntags: [${tags.join(', ')}]\nsource: ${p.url}\n---\n\n${body}\n`);
      console.log(`    ↳ imported article "${p.title}"`);
    } catch (e) { console.warn(`    ! could not import ${path}: ${e.message}`); }
  }
}

// ── Main ─────────────────────────────────────────────────────────────────
async function syncChannel(key, username) {
  const file = `src/data/telegram/${key}.json`;
  const existing = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).filter((p) => !p.sample) : [];
  const byId = new Map(existing.map((p) => [p.msgId, p]));
  const firstRun = existing.length === 0;
  console.log(`\n▸ ${key} (t.me/${username}) — ${existing.length} saved`);

  let before = null, pages = 0, fresh = 0;
  while (pages < MAX_PAGES) {
    const url = `https://t.me/s/${username}${before ? `?before=${before}` : ''}`;
    const html = await (await get(url)).text();
    const found = parsePage(html, key, username);
    if (found.length === 0) {
      if (pages === 0) console.warn(`  ! No posts visible. Is the channel public, and does https://t.me/s/${username} show posts?`);
      break;
    }
    let newOnPage = 0;
    for (const p of found) {
      const old = byId.get(p.msgId);
      if (!old) { newOnPage++; fresh++; }
      byId.set(p.msgId, { ...old, ...p, photos: old?.photos ?? [] }); // refresh edits & view counts
    }
    pages++;
    const minId = Math.min(...found.map((p) => p.msgId));
    if (minId <= 1 || (!firstRun && newOnPage === 0)) break;
    before = minId;
    await sleep(700);
  }

  // download photos for posts that don't have local copies yet
  mkdirSync(`public/tg/${key}`, { recursive: true });
  for (const p of byId.values()) {
    if (p.photoUrls?.length && p.photos.length < p.photoUrls.length) {
      const local = [];
      for (const [i, url] of p.photoUrls.entries()) {
        const ext = (url.match(/\.(jpe?g|png|webp|gif)(\?|$)/i)?.[1] || 'jpg').toLowerCase();
        const dest = `public/tg/${key}/${p.msgId}-${i}.${ext}`;
        if (await download(url, dest)) local.push(`/tg/${key}/${p.msgId}-${i}.${ext}`);
      }
      p.photos = local;
    }
    delete p.photoUrls;
  }

  if (key === 'daily') for (const p of byId.values()) if (/telegra\.ph|graph\.org/.test(p.html)) await importTelegraph(p);

  const all = [...byId.values()].sort((a, b) => b.msgId - a.msgId);
  writeFileSync(file, JSON.stringify(all, null, 2) + '\n');
  console.log(`  ✓ ${fresh} new · ${all.length} total`);
}

const channels = readChannels();
const only = process.argv[2];
const todo = Object.entries(channels).filter(([k, u]) => u && (!only || k === only));
if (todo.length === 0) {
  console.log('No public channel usernames set — skipping public sync.');
  process.exit(0);
}
mkdirSync('src/data/telegram', { recursive: true });
mkdirSync('src/content/articles', { recursive: true });
let failed = 0;
for (const [key, username] of todo) {
  try { await syncChannel(key, username); } catch (e) { failed++; console.error(`  ✗ ${key}: ${e.message}`); }
}
process.exit(failed === todo.length ? 1 : 0);
