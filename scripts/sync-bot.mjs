// ─────────────────────────────────────────────────────────────────────────
//  Private channels → static site, through your own Telegram bot.
//
//  The bot is an admin in each channel, so Telegram sends it every new post.
//  Telegram keeps those posts for the bot for 24 hours, so this runs every
//  6 hours (see .github/workflows/deploy.yml). For posts from before the bot
//  joined, use the history importer: npm run tg:import
//
//  Usage:
//    npm run sync:bot                 save new posts
//    npm run sync:bot -- --discover   list the channels the bot can see, with IDs
//  Needs TELEGRAM_BOT_TOKEN in the environment (a GitHub secret, or a local
//  .env file — never commit it).
// ─────────────────────────────────────────────────────────────────────────
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { readChannels, loadPosts, savePosts, entitiesToHtml, hashtagsOf, privateLink } from './lib/tg.mjs';

const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const BASE = process.env.TG_API_BASE || 'https://api.telegram.org';
const discover = process.argv.includes('--discover');

const fail = (e) => {
  const hint = /Unauthorized|Not Found/.test(e.message) ? ' — check TELEGRAM_BOT_TOKEN'
    : /Conflict/.test(e.message) ? ' — the bot has a webhook set; remove it with deleteWebhook' : '';
  console.error(`✗ Private-channel sync failed: ${e.message}${hint}`);
  process.exit(1);
};
process.on('uncaughtException', fail);
process.on('unhandledRejection', fail);

if (!TOKEN) {
  console.log('TELEGRAM_BOT_TOKEN is not set — skipping private-channel sync.');
  process.exit(0);
}

async function api(method, params = {}) {
  let res;
  try {
    res = await fetch(`${BASE}/bot${TOKEN}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(params),
    });
  } catch (e) { throw new Error(`${method}: network error (${e.cause?.code || e.message})`); }
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(`${method}: ${data.description || res.status}`);  // never echo the URL (it has the token)
  return data.result;
}

async function downloadFile(fileId, destNoExt) {
  const f = await api('getFile', { file_id: fileId });
  if (!f.file_path) return null;
  const ext = (f.file_path.match(/\.(\w+)$/)?.[1] || 'jpg').toLowerCase();
  const dest = `${destNoExt}.${ext}`;
  if (!existsSync(dest)) {
    const res = await fetch(`${BASE}/file/bot${TOKEN}/${f.file_path}`);
    if (!res.ok) return null;
    writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  }
  return dest.replace(/^public/, '');
}

/** The image file_ids in a message (largest photo size, or a picture sent as a file, or a video's cover). */
function imagesOf(m) {
  if (m.photo?.length) return [m.photo.at(-1).file_id];
  if (m.document?.mime_type?.startsWith('image/')) return [m.document.file_id];
  const thumb = m.video?.thumbnail || m.animation?.thumbnail;
  return thumb ? [thumb.file_id] : [];
}

// ── Discover mode ──────────────────────────────────────────────────────────
if (discover) {
  const updates = await api('getUpdates', { timeout: 0, allowed_updates: ['channel_post', 'edited_channel_post', 'my_chat_member'] });
  const chats = new Map();
  for (const u of updates) {
    const chat = (u.channel_post || u.edited_channel_post || u.my_chat_member)?.chat;
    if (chat?.type === 'channel') chats.set(chat.id, chat.title);
  }
  const channels = readChannels();
  if (chats.size === 0) {
    console.log('The bot has not seen any channel yet.\nAdd it as an admin to each channel (or post something in it), then run this again.');
  } else {
    console.log('Channels the bot can see — copy each chatId into src/site.config.ts:\n');
    for (const [id, title] of chats) {
      const key = Object.entries(channels).find(([, c]) => c.title === title)?.[0];
      console.log(`  ${String(id).padEnd(16)} ${title}${key ? `   → ${key}: { chatId: '${id}', … }` : ''}`);
    }
  }
  process.exit(0);
}

// ── Sync mode ────────────────────────────────────────────────────────────
const channels = readChannels();
const byChat = new Map();
for (const [key, c] of Object.entries(channels)) if (c.chatId) byChat.set(c.chatId, key);
const byTitle = new Map(Object.entries(channels).map(([key, c]) => [c.title, key]));

const stores = new Map();                       // key → Map(msgId → post)
const store = (key) => stores.get(key) ?? stores.set(key, loadPosts(key)).get(key);
const unknown = new Map();
let offset, total = 0, fresh = 0;

while (true) {
  const updates = await api('getUpdates', { offset, timeout: 0, limit: 100, allowed_updates: ['channel_post', 'edited_channel_post'] });
  if (updates.length === 0) break;              // this call also confirmed everything before `offset`

  for (const u of updates) {
    const m = u.channel_post || u.edited_channel_post;
    if (!m) continue;
    const chatId = String(m.chat.id);
    const key = byChat.get(chatId) ?? byTitle.get(m.chat.title);
    if (!key) { unknown.set(chatId, m.chat.title); continue; }
    if (!byChat.has(chatId) && !unknown.has(`warn-${key}`)) {
      console.log(`  (matched "${m.chat.title}" by title — add chatId: '${chatId}' to the config to be safe)`);
      unknown.set(`warn-${key}`, '');
    }

    const posts = store(key);
    // Albums arrive as several messages sharing a media_group_id: fold them into the first one.
    let target = m.message_id;
    if (m.media_group_id) {
      const existing = [...posts.values()].find((p) => p.mediaGroup === m.media_group_id);
      if (existing) target = Math.min(existing.msgId, m.message_id);
      if (existing && existing.msgId !== target) { posts.delete(existing.msgId); posts.set(target, { ...existing, msgId: target, id: `${key}-${target}` }); }
    }
    const post = posts.get(target) ?? {
      id: `${key}-${target}`, msgId: target, channel: key,
      date: new Date(m.date * 1000).toISOString(),
      text: '', html: '', photos: [], hashtags: [],
      link: privateLink(chatId, target),
      ...(m.media_group_id ? { mediaGroup: m.media_group_id } : {}),
    };
    if (!posts.has(target)) fresh++;

    const text = m.text ?? m.caption ?? '';
    if (text || u.edited_channel_post) {
      post.text = text;
      post.html = entitiesToHtml(text, m.entities ?? m.caption_entities ?? []);
      post.hashtags = hashtagsOf(text);
    }
    if (!u.edited_channel_post) {
      mkdirSync(`public/tg/${key}`, { recursive: true });
      for (const fileId of imagesOf(m)) {
        const local = await downloadFile(fileId, `public/tg/${key}/${m.message_id}-${post.photos.length}`).catch(() => null);
        if (local && !post.photos.includes(local)) post.photos.push(local);
      }
    }
    posts.set(target, post);
    total++;
  }

  // Save before asking for the next batch: the next getUpdates call tells
  // Telegram we're done with these, and they can't be fetched again.
  for (const [key, posts] of stores) savePosts(key, posts);
  offset = updates.at(-1).update_id + 1;
}

for (const [key, posts] of stores) console.log(`  ✓ ${key}: ${posts.size} posts saved`);
console.log(`Private-channel sync: ${total} updates, ${fresh} new posts.`);
for (const [id, title] of unknown) if (!id.startsWith('warn-')) console.log(`  ! Ignored posts from "${title}" (${id}). Not in src/site.config.ts.`);
